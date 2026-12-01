import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  // Separate build output avoids overwriting an active development server.
  distDir: process.env.STUDYAI_BUILD_DIR || '.next',
  // OAuth callback queries contain short-lived authorization codes.
  logging: { incomingRequests: { ignore: [/\/api\/auth\/callback(?:\/|\?)/] } },
  // VS Code Dev Tunnels rewrites same-origin requests to the local target.
  experimental: { serverActions: { allowedOrigins: ['localhost:9002', '127.0.0.1:9002'] } },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
