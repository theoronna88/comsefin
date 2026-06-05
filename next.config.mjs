import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Gera um servidor Node mínimo em .next/standalone — ideal para imagem Docker enxuta
  output: "standalone",
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Define explicitamente o diretório raiz do projeto (ajuda o tracing do standalone)
  experimental: {
    outputFileTracingRoot: __dirname,
  },
  outputFileTracing: true,
};

export default nextConfig;