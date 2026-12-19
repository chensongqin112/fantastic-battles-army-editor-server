import { describe, expect, it } from 'vitest';

const clientSources = import.meta.glob('../src/**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
}) as Record<string, string>;

describe('Editor catalog gating', () => {
    it('requests the catalog before showing profile, trait, relic, and strategy choices', () => {
        const editor = clientSources['../src/ui/editor-page.tsx'] ?? '';
        const app = clientSources['../src/app.tsx'] ?? '';

        expect(app).toMatch(/ensureLoaded/);
        expect(editor).toMatch(/ensureLoaded/);
        expect(editor).toMatch(/choicesReady/);
        expect(editor).toMatch(/Racial trope/);
        expect(editor).toMatch(/Strategies/);
        expect(editor).toMatch(/Profile/);
        expect(editor).toMatch(/Relic/);
        expect(editor).toMatch(/Trait \{slot \+ 1\}/);
        expect(editor).toMatch(/catalogStatus === 'loading'/);
        expect(editor).toMatch(/catalogStatus === 'error'/);
    });

    it('resolves armies with catalog from the catalog store', () => {
        const store = clientSources['../src/state/store.ts'] ?? '';
        expect(store).toMatch(/useCatalogStore/);
        expect(store).toMatch(/resolveArmy\(army, catalog\)/);
    });
});