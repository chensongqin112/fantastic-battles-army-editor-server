import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const clientDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(clientDir, '..');

export default defineConfig({
  root: clientDir,
  plugins: [react(), tailwindcss()],
  base: process.env.BASE_PATH || '/',
  publicDir: path.resolve(clientDir, 'public'),
  build: {
    outDir: path.resolve(repoRoot, 'client/dist'),
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '@fb/shared': path.resolve(repoRoot, 'shared/src/index.ts'),
    },
  },
  server: {
    fs: {
      allow: [repoRoot],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
      },
    },
  },
});