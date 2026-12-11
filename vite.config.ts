import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    plugins: [react(), tailwindcss()],
    base: process.env.BASE_PATH || '/',
    publicDir: path.resolve(rootDir, 'client/public'),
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
    },
});