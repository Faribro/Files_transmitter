import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // Forces generation of a minimal standalone execution shell
  reactStrictMode: true,
  turbopack: {},
  allowedDevOrigins: ['medical-transmitter.duckdns.org', 'tb-engine.allianceindia.org'],
  // Ensure service workers and manifests can be fetched correctly
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' https://*.vercel.app;",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    // Handle node modules that are used in client-side code
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        stream: false,
        buffer: false,
      };
    }
    
    // Handle canvas module
    config.externals = config.externals || [];
    config.externals.push('canvas');
    
    return config;
  },
};

export default nextConfig;
