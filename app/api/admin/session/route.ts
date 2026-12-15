import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/adminSession';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const session = getAdminSession(req);
  const res = session
    ? NextResponse.json({ user: { email: session.email } })
    : NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
