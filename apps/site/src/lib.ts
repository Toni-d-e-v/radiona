export const GITHUB_URL = 'https://github.com/Toni-d-e-v/radiona';
export const SELF_HOST_GUIDE = '/docs/self-hosting';
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** The public demo, when this build has one (set at build time). */
export const DEMO_URL = process.env.NEXT_PUBLIC_DEMO_URL ?? '';
