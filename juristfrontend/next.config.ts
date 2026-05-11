import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  eslint: {
    // Разрешаем сборку даже при наличии ошибок линтера
    ignoreDuringBuilds: true,
  },
  /* config options here */
  async rewrites() {
    const backendUrl = process.env.BACKEND_PROXY_URL || 'http://backend:8000';
    return [
      {
        source: '/api/:path*/',
        destination: `${backendUrl}/api/:path*/`,
      },
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*/`,
      },
      {
        source: '/ws/:path*',
        destination: `${backendUrl}/ws/:path*/`,
      },
    ];
  },
};

export default nextConfig;
