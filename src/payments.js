import crypto from 'node:crypto';
import { config } from './config.js';
import * as db from './db.js';
import { PLANS, planOf } from './plans.js';
import { sendMessage } from './telegram.js';
import { logError } from './log.js';

// Paystack subscriptions: https://paystack.com/docs/payments/subscriptions
// Amounts are in the smallest currency unit (cents for USD). The server handles two
// callbacks: GET /pay/callback (user returns from checkout) and POST /pay/webhook.
const API = 'https://api.paystack.co';

export function isConfigured() {
  return Boolean(config.paystack.secretKey && config.publicUrl);
}

const mode = () => (config.paystack.secretKey.startsWith('sk_live') ? 'live' : 'test');

function addMonth(date) {
  const next = new Date(date.getTime());
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}

function fmtDate(iso) {
  if (!iso) return 'soon';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? String(iso) : date.toISOString().slice(0, 10);
}

function notify(telegramId, text) {
  sendMessage(telegramId, text).catch((err) => logError('payment notify', err));
}

async function api(pathname, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.paystack.secretKey}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    throw new Error(data.message || `Paystack request failed (${res.status})`);
  }
  return data.data;
}

export function metaOf(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

// Paystack plan code -> Vynqo plan key (from .env or from the codes we created and saved).
export function planKeyForCode(code) {
  if (!code) return null;
  for (const key of Object.keys(PLANS)) {
    if (PLANS[key].price <= 0) continue;
    if (config.paystack.planCodes[key] === code) return key;
    if (db.getMeta(`paystack_plan_${mode()}_${key}`) === code) return key;
  }
  return null;
}

// Uses PAYSTACK_PLAN_PRO / PAYSTACK_PLAN_ELITE when set. Otherwise makes the plan once
// and stores its code, so automatic monthly renewals work without dashboard work.
export async function planCode(planKey) {
  const plan = PLANS[planKey];
  if (!plan || plan.price <= 0) throw new Error('That plan cannot be bought.');
  const fromEnv = config.paystack.planCodes[planKey];
  if (fromEnv) return fromEnv;
  const cacheKey = `paystack_plan_${mode()}_${planKey}`;
  const cached = db.getMeta(cacheKey);
  if (cached) return cached;
  const created = await api('/plan', {
    method: 'POST',
    body: {
      name: `Vynqo ${plan.name}`,
      interval: 'monthly',
      amount: plan.price * 100,
      currency: config.paystack.currency,
      description: `${plan.postsPerMonth} LinkedIn posts a month, written in your voice from Telegram.`,
    },
  });
  if (!created?.plan_code) throw new Error('Paystack did not return a plan code.');
  db.setMeta(cacheKey, created.plan_code);
  return created.plan_code;
}

function cancelRemote(code, token) {
  if (!code || !token || !isConfigured()) return;
  api('/subscription/disable', { method: 'POST', body: { code, token } }).catch((err) =>
    logError('paystack disable old subscription', err),
  );
}

// Gives the user a plan until one month from now (or extends from the current end date
// when the same plan renews). Extra info comes from the payment or the webhook.
export function activate(telegramId, planKey, info = {}) {
  const plan = PLANS[planKey];
  if (!plan || plan.price <= 0) return null;
  const user = db.getUser(telegramId);
  if (!user) return null;
  const now = new Date();
  const current = user.plan === planKey && user.plan_expires_at ? new Date(user.plan_expires_at) : null;
  const base = current && current.getTime() > now.getTime() ? current : now;
  const patch = { plan: planKey, plan_expires_at: addMonth(base).toISOString() };
  if (info.customerCode) patch.paystack_customer_code = info.customerCode;
  if (info.email) patch.email = info.email;
  if (info.subscriptionCode) {
    patch.paystack_subscription_code = info.subscriptionCode;
    if (info.emailToken) patch.paystack_email_token = info.emailToken;
    // A user who changes plans gets a second subscription. Stop the old one so they are not billed twice.
    if (user.paystack_subscription_code && user.paystack_subscription_code !== info.subscriptionCode) {
      cancelRemote(user.paystack_subscription_code, user.paystack_email_token);
    }
  }
  db.updateUser(telegramId, patch);
  return db.getUser(telegramId);
}

export async function startCheckout(user, planKey) {
  const plan = PLANS[planKey];
  if (!plan || plan.price <= 0) throw new Error('That plan cannot be bought.');
  if (!isConfigured()) throw new Error('Payments are not set up on this server.');
  const email = String(user.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Add an email before you pay.');
  const code = await planCode(planKey);
  const data = await api('/transaction/initialize', {
    method: 'POST',
    body: {
      email,
      amount: plan.price * 100,
      currency: config.paystack.currency,
      plan: code,
      callback_url: `${config.publicUrl}/pay/callback`,
      metadata: JSON.stringify({ telegram_id: user.telegram_id, plan: planKey }),
    },
  });
  if (!data?.authorization_url || !data?.reference) throw new Error('Paystack did not return a payment link.');
  db.createPayment({
    reference: data.reference,
    telegramId: user.telegram_id,
    plan: planKey,
    amount: plan.price * 100,
  });
  return { url: data.authorization_url, reference: data.reference };
}

// Calls Paystack to check a payment, then turns the plan on. Safe to call more than once.
export async function verifyPayment(reference) {
  if (!isConfigured()) throw new Error('Payments are not set up on this server.');
  const data = await api(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (data?.status !== 'success') throw new Error(`The payment is not complete (status: ${data?.status || 'unknown'}).`);
  const meta = metaOf(data.metadata);
  const payment = db.getPayment(reference);
  const telegramId = Number(meta.telegram_id || payment?.telegram_id);
  const planKey = meta.plan || payment?.plan;
  const plan = PLANS[planKey];
  if (!telegramId || !plan || plan.price <= 0) throw new Error('This payment is not linked to a Vynqo plan.');
  if (Number(data.amount) < (payment?.amount ?? plan.price * 100)) throw new Error('The paid amount is too low.');
  if (payment && payment.status === 'success') return { telegramId, planKey, already: true };
  const updated = activate(telegramId, planKey, {
    customerCode: data.customer?.customer_code,
    email: data.customer?.email,
    subscriptionCode: data.subscription_code || null,
  });
  if (!updated) throw new Error('The Vynqo user for this payment was not found.');
  if (payment) db.updatePayment(reference, { status: 'success' });
  notify(telegramId, `Payment received. Your ${plan.name} plan is active until ${fmtDate(updated.plan_expires_at)}.`);
  return { telegramId, planKey, already: false };
}

export async function cancelSubscription(user) {
  if (!isConfigured()) throw new Error('Payments are not set up on this server.');
  if (user.plan === 'free') throw new Error('You are already on the Free plan.');
  if (!user.paystack_subscription_code || !user.paystack_email_token) {
    throw new Error('This plan has no card subscription to cancel. An admin changed it.');
  }
  await api('/subscription/disable', {
    method: 'POST',
    body: { code: user.paystack_subscription_code, token: user.paystack_email_token },
  });
  db.updateUser(user.telegram_id, {
    plan: 'free',
    plan_expires_at: null,
    paystack_subscription_code: null,
    paystack_email_token: null,
  });
  return true;
}

// Called when the bot sees a user. Paid plans with a past end date drop back to Free.
export function checkExpiry(user) {
  if (!user || user.plan === 'free' || !user.plan_expires_at) return false;
  if (new Date(user.plan_expires_at).getTime() > Date.now()) return false;
  const oldPlan = planOf(user.plan);
  db.updateUser(user.telegram_id, {
    plan: 'free',
    plan_expires_at: null,
    paystack_subscription_code: null,
    paystack_email_token: null,
  });
  notify(user.telegram_id, `Your ${oldPlan.name} plan has ended. You are on the Free plan now. Send /subscription to upgrade again.`);
  return true;
}

// --- Webhook signatures ---

// New header: Paystack-Signature: t=<unix>,v1=<key id>:<hex hmac>. HMAC-SHA512 over "<t>.<raw body>".
export function verifyTimestamped(rawBody, header, secrets, now = Math.floor(Date.now() / 1000)) {
  if (!Buffer.isBuffer(rawBody) || typeof header !== 'string') return null;
  let t = null;
  const entries = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (key === 't') {
      if (t !== null || !/^[0-9]+$/.test(value)) return null;
      t = Number(value);
    } else if (key === 'v1') {
      const j = value.indexOf(':');
      if (j !== -1) entries.push({ kid: value.slice(0, j), hex: value.slice(j + 1) });
    }
  }
  if (t === null || !entries.length) return null;
  if (Math.abs(now - t) > 300) return null;
  for (const secret of secrets) {
    const expected = crypto.createHmac('sha512', secret).update(`${t}.`).update(rawBody).digest();
    for (const { kid, hex } of entries) {
      if (!/^[0-9a-f]{128}$/.test(hex)) continue;
      if (crypto.timingSafeEqual(expected, Buffer.from(hex, 'hex'))) return kid || 'ok';
    }
  }
  return null;
}

// Older header: x-paystack-signature = HMAC-SHA512 of the raw body with the secret key.
export function verifyLegacy(rawBody, header, secret) {
  if (!Buffer.isBuffer(rawBody) || typeof header !== 'string' || !secret) return false;
  if (!/^[0-9a-f]{128}$/.test(header)) return false;
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(header, 'hex'));
}

export function verifyWebhookSignature(rawBody, headers = {}) {
  const raw = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody));
  const newHeader = headers['paystack-signature'];
  if (typeof newHeader === 'string' && config.paystack.webhookSecret) {
    return Boolean(verifyTimestamped(raw, newHeader, [config.paystack.webhookSecret]));
  }
  const legacy = headers['x-paystack-signature'];
  if (typeof legacy === 'string' && config.paystack.secretKey) {
    return verifyLegacy(raw, legacy, config.paystack.secretKey);
  }
  return false;
}

// --- Webhook events ---

function userFrom(data) {
  const subCode = data?.subscription_code || data?.subscription?.subscription_code || null;
  const customerCode = data?.customer?.customer_code || data?.subscription?.customer?.customer_code || null;
  const email = data?.customer?.email || data?.subscription?.customer?.email || null;
  if (subCode) {
    const user = db.userBySubscriptionCode(subCode);
    if (user) return user;
  }
  if (customerCode) {
    const user = db.userByCustomerCode(customerCode);
    if (user) return user;
  }
  if (email) {
    const user = db.userByEmail(email);
    if (user) return user;
  }
  return null;
}

async function processEvent(event) {
  const type = event?.event;
  const data = event?.data || {};
  const meta = metaOf(data.metadata);

  if (type === 'charge.success') {
    const reference = data.reference || meta.reference;
    const payment = reference ? db.getPayment(reference) : null;
    // Already handled by the callback page or an earlier webhook delivery.
    if (!reference || payment?.status === 'success') return;
    const user = meta.telegram_id ? db.getUser(Number(meta.telegram_id)) : userFrom(data);
    if (!user) return;
    const planKey = meta.plan || payment?.plan || planKeyForCode(data.plan?.plan_code) || user.plan;
    const plan = PLANS[planKey];
    if (!plan || plan.price <= 0) return;
    if (!payment) {
      db.createPayment({ reference, telegramId: user.telegram_id, plan: planKey, amount: Number(data.amount) || 0 });
    }
    db.updatePayment(reference, { status: 'success' });
    const updated = activate(user.telegram_id, planKey, {
      customerCode: data.customer?.customer_code,
      email: data.customer?.email,
      subscriptionCode: data.subscription_code || null,
    });
    if (updated) {
      notify(
        user.telegram_id,
        `Payment received. Your ${plan.name} plan is active until ${fmtDate(updated.plan_expires_at)}.`,
      );
    }
    return;
  }

  if (type === 'subscription.create') {
    const user = userFrom(data);
    if (!user) return;
    const oldCode = user.paystack_subscription_code;
    const oldToken = user.paystack_email_token;
    db.updateUser(user.telegram_id, {
      paystack_subscription_code: data.subscription_code || null,
      paystack_email_token: data.email_token || null,
      paystack_customer_code: data.customer?.customer_code || user.paystack_customer_code,
    });
    if (oldCode && data.subscription_code && oldCode !== data.subscription_code) cancelRemote(oldCode, oldToken);
    if (data.next_payment_date) {
      notify(user.telegram_id, `Your subscription will renew on ${fmtDate(data.next_payment_date)}.`);
    }
    return;
  }

  if (type === 'subscription.not_renew') {
    const user = userFrom(data);
    if (!user || user.plan === 'free') return;
    notify(user.telegram_id, `Renewal is off for your ${planOf(user.plan).name} plan. It stays active until ${fmtDate(user.plan_expires_at)}.`);
    return;
  }

  if (type === 'subscription.disable') {
    const user = userFrom(data);
    if (!user || user.plan === 'free') return;
    const oldPlan = planOf(user.plan);
    db.updateUser(user.telegram_id, {
      plan: 'free',
      plan_expires_at: null,
      paystack_subscription_code: null,
      paystack_email_token: null,
    });
    notify(user.telegram_id, `Your ${oldPlan.name} plan has ended. You are on the Free plan now. Send /subscription to upgrade again.`);
    return;
  }

  if (type === 'invoice.payment_failed') {
    const user = userFrom(data.subscription || data);
    if (!user || user.plan === 'free') return;
    notify(
      user.telegram_id,
      `Your last payment did not go through. Your ${planOf(user.plan).name} plan stays active until ${fmtDate(user.plan_expires_at)}.\nUpdate your card from your Paystack receipt email, or send /subscription.`,
    );
  }
}

export async function handleWebhook(rawBody, headers = {}) {
  if (!isConfigured()) return { status: 503, message: 'Payments are not set up.' };
  if (!verifyWebhookSignature(rawBody, headers)) return { status: 401, message: 'Bad signature.' };
  let event;
  try {
    event = JSON.parse(Buffer.from(rawBody).toString('utf8'));
  } catch {
    return { status: 400, message: 'Bad JSON.' };
  }
  try {
    await processEvent(event);
  } catch (err) {
    logError('paystack webhook', err);
    return { status: 500, message: 'Could not process the event.' };
  }
  return { status: 200, message: 'ok' };
}
