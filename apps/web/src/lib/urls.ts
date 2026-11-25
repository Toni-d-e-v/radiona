/** Base URL of the app itself, for links in email. */
export function appUrl(): string {
  return process.env.APP_URL ?? process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000';
}

/**
 * Base URL for public pages. When the org has a brand domain configured, public
 * links are served under it (white-label); otherwise fall back to the app's
 * configured public base URL.
 */
export function publicBaseUrl(brandDomain: string | null | undefined): string {
  if (brandDomain) return `https://${brandDomain}`;
  return process.env.PUBLIC_BASE_URL ?? process.env.APP_URL ?? 'http://localhost:3000';
}

export function publicPageUrl(brandDomain: string | null | undefined, slug: string): string {
  return `${publicBaseUrl(brandDomain)}/p/${slug}`;
}
