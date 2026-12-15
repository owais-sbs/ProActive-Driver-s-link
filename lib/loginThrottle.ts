/**
 * Best-effort brute-force protection for the admin login.
 * State is in memory, so on serverless hosting it is per instance. It slows
 * guessing down but is not a substitute for a strong ADMIN_PASSWORD.
 */
import 'server-only';

const WINDOW_MS = 15 * 60 * 1000;

type Entry = { failures: number; firstFailureAt: number; lockedUntil: number };
const attempts = new Map<string, Entry>();

/**
 * How long (ms) a client is locked out after `failures` consecutive failed logins.
 * Return 0 for "not locked yet".
 *
 * TODO(human): choose the lockout policy. This placeholder allows 5 failures, then
 * locks for 15 minutes. Consider a growing delay instead (e.g. 30 s, 2 min, 10 min...).
 */
export function lockoutDurationMs(failures: number): number {
  return failures >= 5 ? 15 * 60 * 1000 : 0;
}

/** Milliseconds the caller must still wait, or 0 if they may try. */
export function retryAfterMs(key: string, now = Date.now()): number {
  const entry = attempts.get(key);
  if (!entry) return 0;
  if (entry.lockedUntil > now) return entry.lockedUntil - now;
  if (now - entry.firstFailureAt > WINDOW_MS) attempts.delete(key);
  return 0;
}

export function recordFailure(key: string, now = Date.now()) {
  const prev = attempts.get(key);
  const entry: Entry =
    prev && now - prev.firstFailureAt <= WINDOW_MS
      ? prev
      : { failures: 0, firstFailureAt: now, lockedUntil: 0 };
  entry.failures += 1;
  const lock = lockoutDurationMs(entry.failures);
  if (lock > 0) entry.lockedUntil = now + lock;
  attempts.set(key, entry);

  // Keep the map from growing without bound.
  if (attempts.size > 5000) {
    attempts.forEach((v, k) => {
      if (now - v.firstFailureAt > WINDOW_MS && v.lockedUntil < now) attempts.delete(k);
    });
  }
}

export function recordSuccess(key: string) {
  attempts.delete(key);
}
