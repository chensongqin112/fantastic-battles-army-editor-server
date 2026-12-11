import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { createEmptyArmy } from '@fb/shared';
import express from 'express';

import { createArmyStore } from '../src/army-store.js';
import { createDependencies } from '../src/dependencies.js';
import { readCatalog } from '../src/catalog-reader.js';
import { createRoutedApp } from '../src/routes/index.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const serverRoot = path.join(repoRoot, 'server');
const shippedArmiesPath = path.join(serverRoot, 'data/armies.json');

async function request(
  app: express.Express,
  method: string,
  url: string,
  body?: unknown,
): Promise<{ status: number; headers: http.IncomingHttpHeaders; json: unknown }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('expected server to listen on a port');
  }
  const port = address.port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}${url}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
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

function tempArmiesFile(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'fb-armies-api-'));
  const file = path.join(dir, 'armies.json');
  writeFileSync(file, '{"armies":[]}\n', 'utf8');
  return file;
}

function appWithArmiesFile(file: string): express.Express {
  const catalog = readCatalog();
  const store = createArmyStore(file);
  return createRoutedApp(createDependencies({ store, catalog }));
}

describe('POST /api/armies', () => {
  it('uses parseArmyDocument and resolveArmy from shared with deps.catalog; does not read JSON files directly', () => {
    const sourcePath = fileURLToPath(new URL('../src/routes/armies.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.match(source, /\bparseArmyDocument\b/);
    assert.match(source, /\bresolveArmy\b/);
    assert.match(source, /deps\.catalog/);
    assert.doesNotMatch(source, /\breadFileSync\b/);
    assert.doesNotMatch(source, /catalog\.json/);
    assert.doesNotMatch(source, /armies\.json/);
  });

  it('returns 201 with a lowercase uuid id for a legal ArmyDocument', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const body = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const response = await request(app, 'POST', '/api/armies', body);

    assert.equal(response.status, 201);
    const id = (response.json as { id: string }).id;
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('returns different ids for two POSTs with the same body', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const body = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const first = await request(app, 'POST', '/api/armies', body);
    const second = await request(app, 'POST', '/api/armies', body);

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.notEqual((first.json as { id: string }).id, (second.json as { id: string }).id);
  });

  it('accepts createEmptyArmy(server catalog) with 201', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const body = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const response = await request(app, 'POST', '/api/armies', body);

    assert.equal(response.status, 201);
    assert.equal(typeof (response.json as { id: string }).id, 'string');
  });

  it('returns 422 with issues when pointsLimit is 0 and leaves the armies file unchanged', async () => {
    const file = tempArmiesFile();
    const before = readFileSync(file, 'utf8');
    const catalog = readCatalog();
    const body = { ...createEmptyArmy(catalog), pointsLimit: 0 };
    const app = appWithArmiesFile(file);
    const response = await request(app, 'POST', '/api/armies', body);
    const after = readFileSync(file, 'utf8');

    assert.equal(response.status, 422);
    assert.deepEqual((response.json as { error: string }).error, 'invalid army');
    const issues = (response.json as { issues: string[] }).issues;
    assert.ok(Array.isArray(issues));
    assert.ok(issues.length > 0);
    assert.equal(after, before);
  });

  it('returns 400 for an invalid schema body and leaves the armies file unchanged', async () => {
    const file = tempArmiesFile();
    const before = readFileSync(file, 'utf8');
    const app = appWithArmiesFile(file);
    const response = await request(app, 'POST', '/api/armies', { name: 'not an army document' });
    const after = readFileSync(file, 'utf8');

    assert.equal(response.status, 400);
    assert.deepEqual(response.json, { error: 'invalid army' });
    assert.equal(after, before);
  });

  it('does not mutate shipped armies.json during tests that use a temp file', async () => {
    const before = readFileSync(shippedArmiesPath, 'utf8');
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const app = appWithArmiesFile(file);
    await request(app, 'POST', '/api/armies', createEmptyArmy(catalog));
    const after = readFileSync(shippedArmiesPath, 'utf8');
    assert.equal(after, before);
  });
});

describe('GET /api/armies/:id', () => {
  it('returns 200 and the stored ArmyDocument for a known id', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const body = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const created = await request(app, 'POST', '/api/armies', body);
    const id = (created.json as { id: string }).id;

    const response = await request(app, 'GET', `/api/armies/${id}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.json, body);
  });

  it('returns 404 with not found for an unknown id', async () => {
    const app = appWithArmiesFile(tempArmiesFile());
    const response = await request(
      app,
      'GET',
      '/api/armies/00000000-0000-4000-8000-000000000000',
    );

    assert.equal(response.status, 404);
    assert.deepEqual(response.json, { error: 'not found' });
  });
});

describe('PUT /api/armies/:id', () => {
  it('returns 200 and the document for a legal body; subsequent GET returns the replacement', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const original = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const created = await request(app, 'POST', '/api/armies', original);
    const id = (created.json as { id: string }).id;

    const replacement = { ...createEmptyArmy(catalog), name: 'Updated Legion' };
    const putResponse = await request(app, 'PUT', `/api/armies/${id}`, replacement);

    assert.equal(putResponse.status, 200);
    assert.deepEqual(putResponse.json, replacement);

    const getResponse = await request(app, 'GET', `/api/armies/${id}`);
    assert.equal(getResponse.status, 200);
    assert.deepEqual(getResponse.json, replacement);
  });

  it('returns 404 with not found for an unknown id and leaves the armies file unchanged', async () => {
    const file = tempArmiesFile();
    const before = readFileSync(file, 'utf8');
    const catalog = readCatalog();
    const app = appWithArmiesFile(file);
    const body = createEmptyArmy(catalog);
    const response = await request(
      app,
      'PUT',
      '/api/armies/00000000-0000-4000-8000-000000000000',
      body,
    );
    const after = readFileSync(file, 'utf8');

    assert.equal(response.status, 404);
    assert.deepEqual(response.json, { error: 'not found' });
    assert.equal(after, before);
  });

  it('returns 422 with issues for an illegal army and leaves the stored document unchanged', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const original = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const created = await request(app, 'POST', '/api/armies', original);
    const id = (created.json as { id: string }).id;
    const beforeGet = await request(app, 'GET', `/api/armies/${id}`);

    const invalid = { ...createEmptyArmy(catalog), pointsLimit: 0 };
    const putResponse = await request(app, 'PUT', `/api/armies/${id}`, invalid);
    const afterGet = await request(app, 'GET', `/api/armies/${id}`);

    assert.equal(putResponse.status, 422);
    assert.deepEqual((putResponse.json as { error: string }).error, 'invalid army');
    const issues = (putResponse.json as { issues: string[] }).issues;
    assert.ok(Array.isArray(issues));
    assert.ok(issues.length > 0);
    assert.deepEqual(afterGet.json, beforeGet.json);
  });

  it('returns 400 for an invalid schema body and leaves the stored document unchanged', async () => {
    const file = tempArmiesFile();
    const catalog = readCatalog();
    const original = createEmptyArmy(catalog);
    const app = appWithArmiesFile(file);
    const created = await request(app, 'POST', '/api/armies', original);
    const id = (created.json as { id: string }).id;
    const beforeGet = await request(app, 'GET', `/api/armies/${id}`);

    const putResponse = await request(app, 'PUT', `/api/armies/${id}`, {
      name: 'not an army document',
    });
    const afterGet = await request(app, 'GET', `/api/armies/${id}`);

    assert.equal(putResponse.status, 400);
    assert.deepEqual(putResponse.json, { error: 'invalid army' });
    assert.deepEqual(afterGet.json, beforeGet.json);
  });
});