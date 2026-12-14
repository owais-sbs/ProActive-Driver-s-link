import { NextResponse } from 'next/server';
import { envDiagnostics } from '@/lib/env';
import { secretsDiagnostics } from '@/lib/secrets';

/**
 * Lightweight config check. Never returns secret values.
 */
export async function GET() {
  const env = { ...envDiagnostics(), ...secretsDiagnostics() };
  const ok = env.hasUrl && env.hasServiceRole;

  // TEMPORARY: names only (never values) of env vars that look Supabase/admin related,
  // to spot misspelled variable names in Vercel. Remove once /api/health is ok.
  const seenNames = Object.keys(process.env)
    .filter((k) => /SUP|ANON|SERVICE|ADMIN/i.test(k))
    .sort();

  return NextResponse.json(
    {
      ok,
      env: {
        hasUrl: env.hasUrl,
        hasAnon: env.hasAnon,
        hasServiceRole: env.hasServiceRole,
        nodeEnv: env.nodeEnv,
      },
      seenNames,
      hint: ok
        ? 'Supabase server env looks present.'
        : 'Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY. On Vercel, add them under Project Settings > Environment Variables, then redeploy.',
    },
    { status: ok ? 200 : 503 }
  );
}
