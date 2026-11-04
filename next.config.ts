import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    '/api/*': ['./synthetic-assets/rover-alpha/**/*'],
  },
};

export default nextConfig;
