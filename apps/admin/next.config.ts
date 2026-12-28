import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@doorstep/design-tokens', '@doorstep/api-contracts'],
};

export default nextConfig;
