import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { config } from './config.js';

const SESSION_COOKIE = 'salon_session';
const OAUTH_COOKIE = 'salon_oauth_state';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OAUTH_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

interface LockoutRow {
  failed_attempts: number;
  locked_until: number;
}

interface SessionPayload {
  exp: number;
  email?: string;
}

interface OAuthStatePayload {
  state: string;
  verifier: string;
  exp: number;
}

function signJson(data: object): string {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyJson<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function getSession(request: FastifyRequest): SessionPayload | null {
  const token = request.cookies?.[SESSION_COOKIE];
  const parsed = verifyJson<SessionPayload>(token);
  if (!parsed || !Number.isFinite(parsed.exp) || parsed.exp < Date.now()) {
    return null;
  }
  // When Google Auth is active, enforce that the session belongs to an allowed email
  if (config.googleAuthEnabled) {
    if (!parsed.email || !config.allowedEmails.includes(parsed.email.toLowerCase())) {
      return null;
    }
  }
  return parsed;
}

function verifyPin(inputPin: string): boolean {
  const a = Buffer.from(inputPin.trim());
  const b = Buffer.from(config.appPin);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function resolveOrigin(request: FastifyRequest): string {
  if (config.publicUrl) return config.publicUrl;
  const proto =
    ((request.headers['x-forwarded-proto'] as string | undefined) || (config.isProd ? 'https' : 'http'))
      .split(',')[0]
      .trim();
  const host = (
    (request.headers['x-forwarded-host'] as string | undefined) ||
    request.headers.host ||
    'localhost:4200'
  )
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

export function isAuthenticated(request: FastifyRequest): boolean {
  if (!config.googleAuthEnabled && !config.appPin) return true;
  return getSession(request) !== null;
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
    reply.code(401).send({ error: 'Wymagane zalogowanie.' });
  }
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
): Promise<void> {
  app.get('/api/auth/status', async (request) => {
    const session = getSession(request);
    return {
      authenticated: isAuthenticated(request),
      googleEnabled: config.googleAuthEnabled,
      pinEnabled: !config.googleAuthEnabled && Boolean(config.appPin),
      pinRequired: config.googleAuthEnabled || Boolean(config.appPin),
      userEmail: session?.email ?? null,
      allowDemoReset: !config.isProd,
    };
  });

  // --- Google OAuth 2.0 (Authorization Code + PKCE) ---
  app.get('/api/auth/google', async (request, reply) => {
    if (!config.googleAuthEnabled) {
      return reply.redirect('/?authError=google_not_configured');
    }

    const state = crypto.randomBytes(24).toString('base64url');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

    const oauthCookie = signJson({
      state,
      verifier,
      exp: Date.now() + OAUTH_TTL_MS,
    } satisfies OAuthStatePayload);

    reply.setCookie(OAUTH_COOKIE, oauthCookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      path: '/',
      maxAge: Math.floor(OAUTH_TTL_MS / 1000),
    });

    const redirectUri = `${resolveOrigin(request)}/api/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: config.googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  app.get('/api/auth/google/callback', async (request, reply) => {
    reply.clearCookie(OAUTH_COOKIE, { path: '/' });

    if (!config.googleAuthEnabled) {
      return reply.redirect('/?authError=google_not_configured');
    }

    const query = request.query as { code?: string; state?: string; error?: string };
    if (query.error || !query.code || !query.state) {
      return reply.redirect('/?authError=cancelled');
    }

    const saved = verifyJson<OAuthStatePayload>(request.cookies?.[OAUTH_COOKIE]);
    if (!saved || saved.exp < Date.now() || saved.state !== query.state) {
      return reply.redirect('/?authError=invalid_state');
    }

    try {
      const redirectUri = `${resolveOrigin(request)}/api/auth/google/callback`;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: query.code,
          client_id: config.googleClientId,
          client_secret: config.googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: saved.verifier,
        }),
      });

      if (!tokenRes.ok) {
        request.log.warn({ status: tokenRes.status }, 'Google token exchange failed');
        return reply.redirect('/?authError=failed');
      }

      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        return reply.redirect('/?authError=failed');
      }

      const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { authorization: `Bearer ${tokenJson.access_token}` },
      });

      if (!userRes.ok) {
        return reply.redirect('/?authError=failed');
      }

      const user = (await userRes.json()) as {
        email?: string;
        email_verified?: boolean;
      };

      const email = (user.email ?? '').trim().toLowerCase();
      if (!user.email_verified || !email || !config.allowedEmails.includes(email)) {
        request.log.warn({ email }, 'Blocked unauthorized Google account');
        return reply.redirect('/?authError=unauthorized');
      }

      const sessionToken = signJson({
        exp: Date.now() + SESSION_TTL_MS,
        email,
      } satisfies SessionPayload);

      reply.setCookie(SESSION_COOKIE, sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProd,
        path: '/',
        maxAge: Math.floor(SESSION_TTL_MS / 1000),
      });

      return reply.redirect('/calendar');
    } catch (err) {
      request.log.error(err, 'Google OAuth callback error');
      return reply.redirect('/?authError=failed');
    }
  });

  // --- PIN fallback login (only active when Google Auth is NOT configured) ---
  app.post('/api/auth/login', { preHandler: verifySameOrigin }, async (request, reply) => {
    if (config.googleAuthEnabled) {
      return reply.code(403).send({ error: 'Logowanie odbywa się wyłącznie przez Google.' });
    }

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
    const token = signJson({ exp: Date.now() + SESSION_TTL_MS } satisfies SessionPayload);

    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      path: '/',
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    return { authenticated: true };
  });

  app.post('/api/auth/logout', { preHandler: verifySameOrigin }, async (_request, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { authenticated: false };
  });
}
