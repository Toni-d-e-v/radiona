import type { NextConfig } from 'next';

/** A static site: `next build` writes plain HTML to `out/`, ready for any host. */
const config: NextConfig = {
  output: 'export',
  // docs/tasks/index.html rather than docs/tasks.html: works on any static host.
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
