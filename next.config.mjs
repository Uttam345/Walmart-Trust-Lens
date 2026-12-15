/** @type {import('next').NextConfig} */
const nextConfig = {
  // Freebuff preview hosts must be allowed to load dev assets.
  allowedDevOrigins: ["*.agent37.app", "*.freebuff.site"],
  poweredByHeader: false,
  agentRules: false,
  images: {
    unoptimized: true,
  },
  // A small set of headers for every route. A full script-src policy needs a
  // nonce, so it is not set here.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
