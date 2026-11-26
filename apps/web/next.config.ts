import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type { NextConfig } from 'next';

const monorepoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship raw TypeScript; Next transpiles them.
  transpilePackages: ['@radiona/shared', '@radiona/db'],
  // Trace files from the repo root so pnpm-linked workspace dependencies are
  // resolved correctly in the monorepo.
  outputFileTracingRoot: monorepoRoot,
  // Linting runs as a dedicated workspace step (`pnpm lint`), so skip Next's
  // duplicate build-time lint pass.
  eslint: { ignoreDuringBuilds: true },
  // Server-side BlockNote HTML rendering uses jsdom; keep these external so Next
  // doesn't try to bundle them into the server build.
  // Comments and logo uploads carry images through server actions (10 MB each).
  experimental: { serverActions: { bodySizeLimit: '30mb' } },
  serverExternalPackages: ['@blocknote/server-util', 'jsdom', '@aws-sdk/client-s3', 'pdfkit'],
};

export default nextConfig;
