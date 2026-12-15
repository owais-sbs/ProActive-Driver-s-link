import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/adminSession';

export const dynamic = 'force-dynamic';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
