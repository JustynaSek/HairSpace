import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { config } from './config.js';

const COOKIE_NAME = 'salon_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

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

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!isAuthenticated(request)) {
    reply.code(401).send({ error: 'Wymagane odblokowanie PIN-em.' });
  }
}

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/auth/status', async (request) => {
    return {
      authenticated: isAuthenticated(request),
      pinRequired: Boolean(config.appPin),
    };
  });

  app.post('/api/auth/login', async (request, reply) => {
    const ip = request.ip || 'local';
    const now = Date.now();
    const record = loginAttempts.get(ip);

    if (record && record.resetAt > now && record.count >= MAX_ATTEMPTS) {
      return reply.code(429).send({
        error: 'Zbyt wiele nieudanych prób. Spróbuj ponownie za kilka minut.',
      });
    }

    const parsed = z.object({ pin: z.string().min(1).max(32) }).safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Podaj kod PIN.' });
    }

    if (!verifyPin(parsed.data.pin)) {
      if (!record || record.resetAt <= now) {
        loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
      } else {
        record.count += 1;
      }
      return reply.code(401).send({ error: 'Nieprawidłowy kod PIN.' });
    }

    loginAttempts.delete(ip);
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

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie(COOKIE_NAME, { path: '/' });
    return { authenticated: false };
  });
}
