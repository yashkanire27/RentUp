import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@rentup/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
