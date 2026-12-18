import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(rootDir, 'client');

export default defineConfig({
    root: clientDir,
    plugins: [react(), tailwindcss()],
    base: process.env.BASE_PATH || '/',
    publicDir: path.resolve(clientDir, 'public'),
    build: {
        outDir: path.resolve(rootDir, 'client/dist'),
        emptyOutDir: true,
    },
    resolve: {
        alias: {
            '@fb/shared': path.resolve(rootDir, 'shared/src/index.ts'),
        },
    },
    server: {
        fs: {
            allow: [rootDir],
        },
        proxy: {
            '/api': {
                target: 'http://localhost:3001',
            },
        },
    },
});