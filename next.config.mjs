/** @type {import('next').NextConfig} */
const nextConfig = {
  // Freebuff preview hosts must be allowed to load dev assets.
  allowedDevOrigins: ["*.agent37.app", "*.freebuff.site"],
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  // Headers for every route. A full script-src policy needs a nonce, so it is not set here.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      {
        // API answers hold user data, product data and key state. Never cache them.
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ]
  },
}

export default nextConfig
