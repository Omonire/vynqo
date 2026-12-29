import fs from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) process.loadEnvFile(envPath);

const num = (value, fallback) => (value === undefined || value === '' ? fallback : Number(value));

export const config = {
  port: num(process.env.PORT, 3000),
  publicUrl: (process.env.PUBLIC_URL || '').trim().replace(/\/$/, ''),
  dataFile: process.env.DATA_FILE || 'data/vynqo.db',
  telegramToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
  // Bot username without @. The web page uses it for the "Open Telegram" links.
  telegramBotUsername: (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, ''),
  adminIds: (process.env.ADMIN_TELEGRAM_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean),
  ai: {
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').trim().replace(/\/$/, ''),
    apiKey: (process.env.AI_API_KEY || '').trim(),
    model: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
  },
  linkedin: {
    clientId: (process.env.LINKEDIN_CLIENT_ID || '').trim(),
    clientSecret: (process.env.LINKEDIN_CLIENT_SECRET || '').trim(),
    redirectUri: (process.env.LINKEDIN_REDIRECT_URI || '').trim(),
    apiVersion: (process.env.LINKEDIN_API_VERSION || '202611').trim(),
    stateSecret: (process.env.STATE_SECRET || process.env.LINKEDIN_CLIENT_SECRET || 'dev-secret').trim(),
  },
  paystack: {
    secretKey: (process.env.PAYSTACK_SECRET_KEY || '').trim(),
    // Optional whsec_... signing secret. When empty, the older x-paystack-signature header is checked with the secret key.
    webhookSecret: (process.env.PAYSTACK_WEBHOOK_SECRET || '').trim(),
    currency: (process.env.PAYSTACK_CURRENCY || 'USD').trim().toUpperCase(),
    planCodes: {
      pro: (process.env.PAYSTACK_PLAN_PRO || '').trim(),
      elite: (process.env.PAYSTACK_PLAN_ELITE || '').trim(),
    },
  },
};
