/**
 * Server-only admin authentication.
 *
 * - Credentials are checked on the server against ADMIN_EMAIL / ADMIN_PASSWORD.
 * - A successful login sets an HttpOnly, signed (HMAC-SHA256) session cookie.
 * - The signing key is derived from server secrets, so changing the admin password
 *   or the service role key invalidates every existing session.
 * - Everything fails closed: if the admin env vars are missing, nobody can log in.
 */
import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getAdminEmail, getAdminPassword, getSupabaseServiceRoleKey } from '@/lib/secrets';

export const ADMIN_COOKIE = 'pdlc_admin';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

type SessionPayload = { e: string; exp: number };

export function adminAuthConfigured(): boolean {
  return Boolean(getAdminEmail() && getAdminPassword());
}

function signingKey(): Buffer {
  return createHash('sha256')
    .update(`pdlc-admin-session|${getAdminPassword() ?? ''}|${getSupabaseServiceRoleKey()}`)
    .digest();
}

function sign(data: string): string {
  return createHmac('sha256', signingKey()).update(data).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  // Hash first so both buffers have equal length and comparison is constant-time.
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Constant-time credential check. Returns false if admin env is not configured. */
export function checkCredentials(email: string, password: string): boolean {
  const expectedEmail = getAdminEmail();
  const expectedPassword = getAdminPassword();
  if (!expectedEmail || !expectedPassword) return false;

  // Evaluate both so timing does not reveal which one was wrong.
  const emailOk = safeEqual(email.trim().toLowerCase(), expectedEmail.trim().toLowerCase());
  const passwordOk = safeEqual(password, expectedPassword);
  return emailOk && passwordOk;
}

export function createSessionToken(email: string): string {
  const payload: SessionPayload = {
    e: email.trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

function verifyToken(token: string): SessionPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  if (!safeEqual(sig, sign(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.e !== 'string' || typeof payload.exp !== 'number') return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return undefined;
}

/** Returns the logged-in admin's email, or null. Never throws. */
export function getAdminSession(req: Request): { email: string } | null {
  try {
    if (!adminAuthConfigured()) return null;
    const token = readCookie(req, ADMIN_COOKIE);
    if (!token) return null;
    const payload = verifyToken(token);
    return payload ? { email: payload.e } : null;
  } catch {
    return null;
  }
}

/** Use at the top of protected route handlers: `const denied = requireAdmin(req); if (denied) return denied;` */
export function requireAdmin(req: Request): NextResponse | null {
  if (getAdminSession(req)) return null;
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set({
    name: ADMIN_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}
