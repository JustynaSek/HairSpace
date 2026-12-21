import path from 'node:path';

function parseAllowedEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

const googleClientId = (process.env.GOOGLE_CLIENT_ID ?? '').trim();
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? '').trim();
const allowedEmails = parseAllowedEmails(process.env.ALLOWED_EMAILS);

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  databasePath: path.resolve(process.env.DATABASE_PATH || './data/salon.db'),
  appPin: (process.env.APP_PIN ?? '1234').trim(),
  sessionSecret:
    process.env.SESSION_SECRET || 'dev-salon-studio-secret-change-in-prod',
  isProd: process.env.NODE_ENV === 'production',
  staticDir: process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : null,
  publicUrl: (process.env.PUBLIC_URL ?? '').trim().replace(/\/+$/, ''),
  googleClientId,
  googleClientSecret,
  allowedEmails,
  googleAuthEnabled: Boolean(
    googleClientId && googleClientSecret && allowedEmails.length > 0,
  ),
};
