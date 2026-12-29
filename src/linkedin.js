import crypto from 'node:crypto';
import { config } from './config.js';

const AUTH_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';
const POSTS_URL = 'https://api.linkedin.com/rest/posts';

export function isConfigured() {
  const li = config.linkedin;
  return Boolean(li.clientId && li.clientSecret && config.publicUrl);
}

function redirectUri() {
  return config.linkedin.redirectUri || `${config.publicUrl}/linkedin/callback`;
}

function sign(value) {
  return crypto.createHmac('sha256', config.linkedin.stateSecret).update(String(value)).digest('hex').slice(0, 24);
}

export function connectUrl(telegramId) {
  const state = `${telegramId}.${sign(telegramId)}`;
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.linkedin.clientId,
    redirect_uri: redirectUri(),
    state,
    scope: 'openid profile w_member_social',
  });
  return `${AUTH_URL}?${params}`;
}

export function verifyState(state) {
  if (typeof state !== 'string') return null;
  const [id, sig] = state.split('.');
  if (!id || !sig) return null;
  const expected = sign(id);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return id;
}

export async function exchangeCode(code) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      client_id: config.linkedin.clientId,
      client_secret: config.linkedin.clientSecret,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `LinkedIn token exchange failed (${res.status})`);
  }
  return data;
}

export async function fetchProfile(accessToken) {
  const res = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.sub) {
    throw new Error(data.message || `LinkedIn profile fetch failed (${res.status})`);
  }
  const name = data.name || [data.given_name, data.family_name].filter(Boolean).join(' ') || 'LinkedIn member';
  return { personId: String(data.sub), name };
}

// Publish a text post to the member's personal profile (w_member_social).
export async function publishPost(accessToken, personId, text) {
  const res = await fetch(POSTS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'LinkedIn-Version': config.linkedin.apiVersion,
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author: `urn:li:person:${personId}`,
      commentary: text,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`LinkedIn refused the post (${res.status}). ${body.slice(0, 180)}`);
  }
  return res.headers.get('x-restli-id') || 'posted';
}
