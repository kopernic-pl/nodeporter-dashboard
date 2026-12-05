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

export default withBundleAnalyzer(nextConfig);
