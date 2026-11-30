/**
 * The public demo. Off unless DEMO_MODE=1. The accounts are shown on the login
 * page, so they protect nothing: everything resets every night.
 */
export const DEMO_ENABLED = process.env.DEMO_MODE === '1';

export const DEMO_ACCOUNTS = {
  agency: {
    email: process.env.DEMO_STAFF_EMAIL ?? 'ana@studionord.example',
    password: process.env.DEMO_STAFF_PASSWORD ?? 'try-radiona',
    label: 'the agency',
  },
  client: {
    email: process.env.DEMO_CLIENT_EMAIL ?? 'ivana@acme.example',
    password: process.env.DEMO_CLIENT_PASSWORD ?? 'try-radiona',
    label: 'the client',
  },
} as const;

export function isDemoAccount(email: string): boolean {
  const lower = email.toLowerCase();
  return Object.values(DEMO_ACCOUNTS).some((account) => account.email.toLowerCase() === lower);
}
