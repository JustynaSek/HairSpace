import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { config } from './config.js';
import { openDatabase } from './db/database.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { registerAuthRoutes } from './auth.js';
import { registerSalonRoutes } from './routes/salon.routes.js';

async function start() {
  const db = openDatabase(config.databasePath);
  seedDatabaseIfEmpty(db, false);

  const app = Fastify({
    logger: true,
    trustProxy: true,
  });

  await app.register(fastifyCookie);

  // Security headers for all responses
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Frame-Options', 'DENY');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (config.isProd) {
      reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    return payload;
  });

  // Healthcheck for Fly.io
  app.get('/api/health', async () => ({
    status: 'ok',
    db: path.basename(config.databasePath),
  }));

  await registerAuthRoutes(app, db);
  await registerSalonRoutes(app, db);

  // Serve Angular PWA static files when STATIC_DIR is configured (Docker / Fly.io)
  if (config.staticDir && fs.existsSync(config.staticDir)) {
    await app.register(fastifyStatic, {
      root: config.staticDir,
      prefix: '/',
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('ngsw.json') ||
          filePath.endsWith('ngsw-worker.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    });

    // SPA fallback for Angular routes (/calendar, /clients/:id, /services)
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'Not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  const shutdown = async () => {
    await app.close();
    db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.port, host: config.host });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
