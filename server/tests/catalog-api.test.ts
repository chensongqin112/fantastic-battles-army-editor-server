import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { catalogFilePath, readCatalog } from '../src/catalog-reader.js';
import { createDependencies } from '../src/dependencies.js';
import { createServerApp } from '../src/server.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const serverRoot = path.join(repoRoot, 'server');
const armiesPath = path.join(serverRoot, 'data/armies.json');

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

async function request(
  app: express.Express,
  method: string,
  url: string,
): Promise<{ status: number; headers: http.IncomingHttpHeaders; json: unknown }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('expected server to listen on a port');
  }
  const port = address.port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}${url}`, { method });
    const text = await response.text();
    let json: unknown = undefined;
    const contentType = response.headers.get('content-type') ?? '';
    if (text.length > 0 && contentType.includes('application/json')) {
      json = JSON.parse(text) as unknown;
    }
    return { status: response.status, headers: Object.fromEntries(response.headers), json };
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

describe('catalog API', () => {
  it('documents the catalog reader in source', () => {
    const sourcePath = fileURLToPath(new URL('../src/catalog-reader.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.match(
      source,
      /The only catalog file\. The editor loads this document from the API\./,
    );
  });

  it('has exactly one catalog.json at server/data/catalog.json in the repository', () => {
    const matches: string[] = [];
    findCatalogJsonFiles(repoRoot, repoRoot, matches);
    assert.deepEqual(matches.sort(), ['server/data/catalog.json']);
  });

  it('createDependencies() loads catalog from the default file', () => {
    const deps = createDependencies();
    assert.equal(deps.catalog.version, '1.2');
    assert.equal(catalogFilePath(), path.join(serverRoot, 'data/catalog.json'));
  });

  it('createDependencies() loads catalog from CATALOG_FILE when set', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'fb-catalog-'));
    const file = path.join(dir, 'catalog.json');
    writeFileSync(file, JSON.stringify({ version: '9.9', characters: [], companies: [], traits: [], relics: [], strategies: [], limits: { maxStrategies: 1 } }), 'utf8');
    const previous = process.env.CATALOG_FILE;
    process.env.CATALOG_FILE = file;
    try {
      const deps = createDependencies();
      assert.equal(deps.catalog.version, '9.9');
      assert.deepEqual(readCatalog(), deps.catalog);
    } finally {
      if (previous === undefined) {
        delete process.env.CATALOG_FILE;
      } else {
        process.env.CATALOG_FILE = previous;
      }
    }
  });

  it('GET /api/catalog returns 200 application/json with version 1.2 and does not mutate armies.json', async () => {
    const before = readFileSync(armiesPath, 'utf8');
    const app = createServerApp(createDependencies());
    const response = await request(app, 'GET', '/api/catalog');
    const after = readFileSync(armiesPath, 'utf8');

    assert.equal(response.status, 200);
    assert.match(String(response.headers['content-type'] ?? ''), /application\/json/);
    assert.equal((response.json as { version: string }).version, '1.2');
    assert.equal(after, before);
  });
});