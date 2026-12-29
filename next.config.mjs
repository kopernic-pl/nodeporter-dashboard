import { readdirSync } from 'node:fs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import createBundleAnalyzer from '@next/bundle-analyzer';

const withBundleAnalyzer = createBundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig = {
  allowedDevOrigins: ['192.168.1.36'],
  reactStrictMode: true,
  compiler: {
    styledComponents: true,
  },
};

export default function config(phase) {
  if (
    phase === PHASE_PRODUCTION_BUILD &&
    readdirSync(import.meta.dirname).some((name) => name === '.env' || name.startsWith('.env.'))
  ) {
    throw new Error('Use npm run build to exclude local .env files from the build.');
  }
  return withBundleAnalyzer(nextConfig);
}
