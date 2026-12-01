import { defineConfig, devices } from '@playwright/test';

/**
 * E2E config. Assumes a running app + a migrated, seeded database:
 *
 *   DATABASE_URL=... pnpm db:migrate && pnpm --filter @radiona/db run seed
 *   DATABASE_URL=... pnpm --filter @radiona/web start
 *
 * Or let Playwright boot it via `webServer` below (set E2E_BASE_URL to skip).
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3300';

const collabPort = process.env.COLLAB_PORT ?? '1234';
const serverEnv = {
  AUTH_SECRET: process.env.AUTH_SECRET ?? 'e2e-secret',
  COLLAB_SECRET: process.env.COLLAB_SECRET ?? 'e2e-collab',
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY ?? 'e2e-encryption',
  LOCAL_STORAGE_PATH: process.env.LOCAL_STORAGE_PATH ?? '.data/e2e-uploads',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://app:app@localhost:5432/app',
  // The app talks to the stand-in GitHub below, never the real one.
  GITHUB_API_URL: `http://127.0.0.1:${process.env.GITHUB_MOCK_PORT ?? '3399'}`,
};

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    // Lets a machine with a different browser build run the suite.
    launchOptions: { executablePath: process.env.E2E_CHROMIUM || undefined },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: 'pnpm start',
          url: `${baseURL}/healthz`,
          // Never reuse: a leftover `next start` keeps its old build manifest in
          // memory while `.next` has moved on, so it serves HTML pointing at
          // chunks that now 400. The page then renders with no JavaScript at all
          // and every client interaction looks mysteriously dead.
          reuseExistingServer: false,
          timeout: 60_000,
          env: { ...serverEnv, PORT: '3300', HOSTNAME: '127.0.0.1', APP_URL: baseURL },
        },
        {
          // The editor is part of what we test, so the collab server runs too. Its
          // port must match the NEXT_PUBLIC_COLLAB_URL the app was built with.
          command: 'pnpm --filter @radiona/collab start',
          port: Number.parseInt(collabPort, 10),
          reuseExistingServer: false,
          timeout: 60_000,
          env: { ...serverEnv, COLLAB_PORT: collabPort },
        },
        {
          command: 'pnpm exec tsx e2e/github-mock.ts',
          port: Number.parseInt(process.env.GITHUB_MOCK_PORT ?? '3399', 10),
          reuseExistingServer: false,
          timeout: 30_000,
        },
      ],
});
