import type { NextConfig } from 'next';

// Static export so the app can be hosted on GitHub Pages. NEXT_PUBLIC_BASE_PATH
// is set to the repository name in the deploy workflow; local dev uses the root.
const nextConfig: NextConfig = {
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  images: { unoptimized: true },
};

export default nextConfig;
