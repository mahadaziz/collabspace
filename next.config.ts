import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@prisma/client', 'prisma', 'yjs'],
  // `next dev` would otherwise add an AGENTS.md to the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
