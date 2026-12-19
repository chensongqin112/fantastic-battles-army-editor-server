import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createEmptyArmy, resolveArmy } from '../src/index.ts';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function findCatalogJsonFiles(dir: string, relativeTo: string, matches: string[]): void {
    for (const name of readdirSync(dir)) {
        if (name === 'node_modules' || name === '.git' || name === '.agent-runs') continue;
        const absolute = path.join(dir, name);
        const st = statSync(absolute);
        if (st.isDirectory()) {
            findCatalogJsonFiles(absolute, relativeTo, matches);
        } else if (name === 'catalog.json') {
            matches.push(path.relative(relativeTo, absolute));
        }
    }
}

describe('FB-0001 workspace skeleton', () => {
    it('has only server/data/catalog.json in the repository tree', () => {
        const matches: string[] = [];
        findCatalogJsonFiles(repoRoot, repoRoot, matches);
        expect(matches.sort()).toEqual(['server/data/catalog.json']);
    });

    it('exports createEmptyArmy(catalog) and resolveArmy(army, catalog)', () => {
        const catalogJson = JSON.parse(
            readFileSync(path.join(repoRoot, 'server/data/catalog.json'), 'utf8'),
        );
        const army = createEmptyArmy(catalogJson);
        expect(army.catalogVersion).toBe(catalogJson.version);
        const resolved = resolveArmy(army, catalogJson);
        expect(resolved.entries.length).toBeGreaterThan(0);
    });

    it('ignores node_modules/, coverage/, and server/dist/ in .gitignore', () => {
        const gitignore = readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');
        expect(gitignore).toMatch(/node_modules\//);
        expect(gitignore).toMatch(/coverage\//);
        expect(gitignore).toMatch(/server\/dist\//);
    });

    it('builds the client to client/dist and deploy uploads client/dist', () => {
        const viteConfig = readFileSync(path.join(repoRoot, 'client/vite.config.ts'), 'utf8');
        expect(viteConfig).toContain('client/dist');
        const deploy = readFileSync(path.join(repoRoot, '.github/workflows/deploy.yml'), 'utf8');
        expect(deploy).toContain('path: client/dist');
    });
});