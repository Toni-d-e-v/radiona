import { NextResponse, type NextRequest } from 'next/server';
import { getBrandDomain } from '@radiona/db';

/**
 * Host-based routing for white-label public pages: the brand domain serves
 * `/p/*` and the assets it needs, and nothing else of the app.
 */
let cached: { value: string | null; until: number } | null = null;

async function brandDomain(): Promise<string | null> {
  const now = Date.now();
  if (cached && cached.until > now) return cached.value;
  const value = await getBrandDomain().catch(() => null);
  cached = { value, until: now + 30_000 };
  return value;
}

function appHost(): string | null {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL).hostname : null;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').split(':')[0]?.toLowerCase();
  const brand = await brandDomain();
  // Never lock people out when the brand domain is set to the app's own host.
  if (!brand || host !== brand || host === appHost()) return NextResponse.next();

  const { pathname } = request.nextUrl;
  // The organization's logo appears on public pages; it is public by design.
  if (
    pathname.startsWith('/p/') ||
    pathname.startsWith('/api/images/') ||
    pathname === '/healthz'
  ) {
    return NextResponse.next();
  }
  return new NextResponse('Not found', { status: 404 });
}

export const config = {
  runtime: 'nodejs',
  matcher: ['/((?!_next/|favicon.ico).*)'],
};
