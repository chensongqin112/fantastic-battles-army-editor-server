import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    root: rootDir,
    test: {
        include: ['client/tests/**/*.test.ts', 'client/src/**/*.test.ts'],
    },
    resolve: {
        alias: {
            '@fb/shared': path.resolve(rootDir, 'shared/src/index.ts'),
        },
    },
});