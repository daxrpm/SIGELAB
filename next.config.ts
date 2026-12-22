import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Supporting documents (PDF, 5 MB at most) go through a Server Action.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
}
export default nextConfig
