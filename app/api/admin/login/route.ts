import { NextResponse } from 'next/server';
import {
  adminAuthConfigured,
  checkCredentials,
  createSessionToken,
  setSessionCookie,
} from '@/lib/adminSession';
import { recordFailure, recordSuccess, retryAfterMs } from '@/lib/loginThrottle';

export const dynamic = 'force-dynamic';

function clientKey(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

export async function POST(req: Request) {
  if (!adminAuthConfigured()) {
    return NextResponse.json(
      { error: 'Admin login is not configured on the server.' },
      { status: 503 }
    );
  }

  const key = clientKey(req);
  const wait = retryAfterMs(key);
  if (wait > 0) {
    return NextResponse.json(
      { error: 'Too many failed attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(wait / 1000)) } }
    );
  }

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password || !checkCredentials(email, password)) {
    recordFailure(key);
    // Small fixed delay makes rapid guessing slower.
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  recordSuccess(key);
  const res = NextResponse.json({ ok: true, user: { email: email.trim().toLowerCase() } });
  setSessionCookie(res, createSessionToken(email));
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
