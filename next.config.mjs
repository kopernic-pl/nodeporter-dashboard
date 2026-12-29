import nextEnv from '@next/env';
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
  if (phase === PHASE_PRODUCTION_BUILD) {
    // Next.js inlines referenced NEXT_PUBLIC_ values into browser bundles.
    const { parsedEnv } = nextEnv.loadEnvConfig(import.meta.dirname);
    if (Object.keys(parsedEnv ?? {}).some((key) => key.startsWith('NEXT_PUBLIC_'))) {
      throw new Error('Pass public build variables through the shell or CI instead of .env files.');
    }
  }
  return withBundleAnalyzer(nextConfig);
}
