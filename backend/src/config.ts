import path from 'node:path';

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  databasePath: path.resolve(process.env.DATABASE_PATH || './data/salon.db'),
  appPin: (process.env.APP_PIN ?? '1234').trim(),
  sessionSecret:
    process.env.SESSION_SECRET || 'dev-salon-studio-secret-change-in-prod',
  isProd: process.env.NODE_ENV === 'production',
  staticDir: process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : null,
};
