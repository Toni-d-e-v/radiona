import { defineConfig } from 'vitest/config';

/**
 * Unit tests only. The Playwright suite lives in `e2e/` and is run by
 * `pnpm test:e2e` — it must not be collected by vitest.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**', '.next/**'],
  },
});
