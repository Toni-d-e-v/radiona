import 'server-only';
import { headers } from 'next/headers';

/**
 * Minimal in-memory fixed-window rate limiter. Sufficient for a single-instance
 * self-host (the default deployment). For multi-instance, back this with Redis.
 */
interface Bucket {
  count: number;
  resetAt: number;
}
const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt < now) {
    // Drop expired windows so attacker-chosen keys can't grow the map forever.
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k);
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  existing.count += 1;
  if (existing.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000),
    };
  }
  return { ok: true, remaining: limit - existing.count, retryAfterSeconds: 0 };
}

/** Forget a key's count, e.g. once a login has succeeded. */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Best-effort client IP from proxy headers. A client can forge these when no proxy
 * overwrites them, so anything guessable must also be limited per account.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() ?? 'unknown';
  return h.get('x-real-ip') ?? 'unknown';
}

/** Convenience: rate-limit the current request by IP under a namespace. */
export async function rateLimitByIp(
  namespace: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const ip = await clientIp();
  return rateLimit(`${namespace}:${ip}`, limit, windowMs);
}
