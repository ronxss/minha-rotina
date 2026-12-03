/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // jsdom roda o arquivo original no servidor (resumo da Alexa e ações) e não deve ser empacotado
  serverExternalPackages: ['jsdom', 'web-push'],
  // os Route Handlers leem o motor original em public/legacy
  outputFileTracingIncludes: {
    '/api/briefing': ['./public/legacy/**/*'],
    '/api/sleep': ['./public/legacy/**/*'],
    '/api/alexa-action': ['./public/legacy/**/*'],
    '/api/tv': ['./public/legacy/**/*'],
    '/api/push/tick': ['./public/legacy/**/*']
  },
  experimental: { optimizePackageImports: ['@mantine/core', '@mantine/hooks', '@tabler/icons-react'] },
  async headers() {
    return [
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/legacy/:path*', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }
    ];
  }
};
export default nextConfig;
