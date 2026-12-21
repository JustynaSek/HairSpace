import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { config } from './config.js';

const COOKIE_NAME = 'salon_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

interface LockoutRow {
  failed_attempts: number;
  locked_until: number;
}

function signToken(expiresAt: number): string {
  const payload = String(expiresAt);
  const sig = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function verifyPin(inputPin: string): boolean {
  const a = Buffer.from(inputPin.trim());
  const b = Buffer.from(config.appPin);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAuthenticated(request: FastifyRequest): boolean {
  if (!config.appPin) return true;
  const token = request.cookies?.[COOKIE_NAME];
  return verifyToken(token);
}

export async function verifySameOrigin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return;
  }
  const origin = request.headers.origin;
  if (!origin) {
    return;
  }
  const expectedHost = (
    (request.headers['x-forwarded-host'] as string | undefined) ||
    request.headers.host ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (!expectedHost || originHost !== expectedHost) {
      reply.code(403).send({ error: 'Niedozwolone źródło żądania (Origin).' });
    }
  } catch {
    reply.code(403).send({ error: 'Nieprawidłowy nagłówek Origin.' });
  }
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!isAuthenticated(request)) {
    reply.code(401).send({ error: 'Wymagane odblokowanie aplikacji.' });
  }
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
): Promise<void> {
  app.get('/api/auth/status', async (request) => {
    return {
      authenticated: isAuthenticated(request),
      pinRequired: Boolean(config.appPin),
      allowDemoReset: !config.isProd,
    };
  });

  app.post('/api/auth/login', { preHandler: verifySameOrigin }, async (request, reply) => {
    const now = Date.now();
    const state = db
      .prepare('SELECT failed_attempts, locked_until FROM auth_lockout WHERE id = 1')
      .get() as unknown as LockoutRow;

    if (state && state.locked_until > now) {
      const minutesLeft = Math.max(1, Math.ceil((state.locked_until - now) / 60000));
      return reply.code(429).send({
        error: `Zbyt wiele nieudanych prób. Spróbuj ponownie za ${minutesLeft} min.`,
      });
    }

    const parsed = z.object({ pin: z.string().min(1).max(64) }).safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Podaj kod PIN lub hasło.' });
    }

    if (!verifyPin(parsed.data.pin)) {
      const currentAttempts = state && state.locked_until <= now ? state.failed_attempts : 0;
      const nextAttempts = currentAttempts + 1;
      const lockedUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;

      db.prepare(
        'UPDATE auth_lockout SET failed_attempts = ?, locked_until = ? WHERE id = 1',
      ).run(lockedUntil ? 0 : nextAttempts, lockedUntil);

      if (lockedUntil) {
        return reply.code(429).send({
          error: 'Przekroczono limit 5 prób. Logowanie zablokowane na 15 minut.',
        });
      }

      const remaining = MAX_FAILED_ATTEMPTS - nextAttempts;
      return reply.code(401).send({
        error: `Nieprawidłowy kod (pozostało prób: ${remaining}).`,
      });
    }

    db.prepare('UPDATE auth_lockout SET failed_attempts = 0, locked_until = 0 WHERE id = 1').run();
    const token = signToken(Date.now() + SESSION_TTL_MS);

    reply.setCookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      path: '/',
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    return { authenticated: true };
  });

  app.post('/api/auth/logout', { preHandler: verifySameOrigin }, async (_request, reply) => {
    reply.clearCookie(COOKIE_NAME, { path: '/' });
    return { authenticated: false };
  });
}
