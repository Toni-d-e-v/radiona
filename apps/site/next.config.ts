import type { NextConfig } from 'next';

/** A static site: `next build` writes plain HTML to `out/`, ready for any host. */
const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
