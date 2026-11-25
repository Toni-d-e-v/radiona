import { NextResponse } from 'next/server';

/**
 * Liveness probe used by Docker/compose healthchecks and load balancers.
 * Intentionally dependency-free: it must return quickly without touching the
 * database, so an unhealthy DB does not mask an otherwise-live web process.
 */
export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json({ status: 'ok', service: 'web' });
}
