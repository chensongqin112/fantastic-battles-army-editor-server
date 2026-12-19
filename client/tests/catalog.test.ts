import { describe, expect, it, vi } from 'vitest';
import { catalogApiUrl, loadCatalog } from '../src/catalog.ts';

const clientSources = import.meta.glob('../src/**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
}) as Record<string, string>;

describe('loadCatalog', () => {
    it('uses fetch and requests /api/catalog when VITE_API_URL is unset', async () => {
        expect(catalogApiUrl('')).toBe('/api/catalog');

        const fetchFn = vi.fn(async () => ({
            ok: true,
            json: async () => ({ version: '1.2' }),
        }));
        const catalog = await loadCatalog(fetchFn as unknown as typeof fetch, '');
        expect(fetchFn).toHaveBeenCalledWith('/api/catalog');
        expect(catalog.version).toBe('1.2');
    });

    it('requests ${origin}/api/catalog when VITE_API_URL is set', async () => {
        expect(catalogApiUrl('http://localhost:3001')).toBe('http://localhost:3001/api/catalog');
        expect(catalogApiUrl('https://api.example.com/v1')).toBe('https://api.example.com/api/catalog');

        const fetchFn = vi.fn(async () => ({
            ok: true,
            json: async () => ({ version: '9' }),
        }));
        await loadCatalog(fetchFn as unknown as typeof fetch, 'http://localhost:3001/extra');
        expect(fetchFn).toHaveBeenCalledWith('http://localhost:3001/api/catalog');
    });

    it('throws when the catalog response is not ok', async () => {
        const fetchFn = vi.fn(async () => ({ ok: false, status: 500 }));
        await expect(loadCatalog(fetchFn as unknown as typeof fetch, '')).rejects.toThrow(/Failed to load catalog/);
    });
});

describe('client catalog source wiring', () => {
    it('does not import or bundle catalog.json from client/src', () => {
        for (const [path, text] of Object.entries(clientSources)) {
            expect(text, path).not.toMatch(/catalog\.json/);
        }
    });

    it('passes fetched catalog into shared catalogContext', () => {
        const catalogStore = clientSources['../src/state/catalog-store.ts'] ?? '';
        expect(catalogStore).toMatch(/loadCatalog/);
        expect(catalogStore).toMatch(/catalogContext\(/);
    });

    it('does not call /api/armies from client source', () => {
        for (const [path, text] of Object.entries(clientSources)) {
            expect(text, path).not.toContain('/api/armies');
        }
    });

    it('keeps fb-army-editor-v1 and share param a in codec', () => {
        const codec = clientSources['../src/state/codec.ts'] ?? '';
        expect(codec).toContain("export const STORAGE_KEY = 'fb-army-editor-v1'");
        expect(codec).toContain("export const SHARE_PARAM = 'a'");
    });
});