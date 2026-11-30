import type { NextConfig } from 'next';

/** A static site: `next build` writes plain HTML to `out/`, ready for any host. */
const config: NextConfig = {
  output: 'export',
  // docs/tasks/index.html rather than docs/tasks.html: works on any static host.
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  // Lets a release build run next to a dev server without sharing `.next`;
  // with a custom folder the static export lands in it instead of `out/`.
  distDir: process.env.SITE_DIST_DIR ?? '.next',
};

export default config;
