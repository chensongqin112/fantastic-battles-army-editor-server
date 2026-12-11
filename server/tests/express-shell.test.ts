import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { createApp } from '../src/create-app.js';
import { createDependencies } from '../src/dependencies.js';
import { HttpError } from '../src/http-error.js';
import { createRoutedApp } from '../src/routes/index.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const serverRoot = path.join(repoRoot, 'server');

async function request(
  app: express.Express,
  method: string,
  url: string,
  body?: string,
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
      body,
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

describe('express shell', () => {
  it('depends on express major version >= 5', () => {
    const pkg = JSON.parse(readFileSync(path.join(serverRoot, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const range = pkg.dependencies.express;
    assert.ok(range, 'express dependency is required');
    const major = Number.parseInt(range.replace(/^\D*/, ''), 10);
    assert.ok(major >= 5, `express major version must be >= 5, got range ${range}`);
  });

  it('documents the composition root in dependencies source', () => {
    const sourcePath = fileURLToPath(new URL('../src/dependencies.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.match(source, /Composition root\. Routes receive this object\./);
  });

  it('createDependencies() builds the JSON army store and catalog; overrides apply', () => {
    const defaultDeps = createDependencies();
    assert.equal(typeof defaultDeps.store.get, 'function');
    assert.equal(typeof defaultDeps.store.insert, 'function');
    assert.equal(defaultDeps.catalog.version, '1.2');

    const override = {
      get: () => undefined,
      insert: () => ({ id: 'x', army: {} as never }),
      replace: () => ({ id: 'x', army: {} as never }),
    };
    const customStore = createDependencies({ store: override });
    assert.equal(customStore.store, override);

    const customCatalog = createDependencies({
      catalog: { ...defaultDeps.catalog, version: 'override' },
    });
    assert.equal(customCatalog.catalog.version, 'override');
  });

  it('maps HttpError, invalid JSON, and other throws in error middleware', async () => {
    const app = createApp(createDependencies());
    const apiRouter = app.locals.apiRouter as express.Router;
    apiRouter.get('/probe-http-error', () => {
      throw new HttpError(418, 'teapot');
    });
    apiRouter.get('/probe-internal', () => {
      throw new Error('boom');
    });

    const httpErr = await request(app, 'GET', '/probe-http-error');
    assert.equal(httpErr.status, 418);
    assert.deepEqual(httpErr.json, { error: 'teapot' });

    const invalidJson = await request(app, 'POST', '/probe-http-error', '{');
    assert.equal(invalidJson.status, 400);
    assert.deepEqual(invalidJson.json, { error: 'invalid json' });

    const internal = await request(app, 'GET', '/probe-internal');
    assert.equal(internal.status, 500);
    assert.deepEqual(internal.json, { error: 'internal error' });
  });

  it('omits Access-Control-Allow-Origin when CORS_ORIGIN is unset', async () => {
    const previous = process.env.CORS_ORIGIN;
    delete process.env.CORS_ORIGIN;
    try {
      const app = createApp(createDependencies());
      const apiRouter = app.locals.apiRouter as express.Router;
      apiRouter.get('/probe-cors', (_req, res) => {
        res.status(200).json({ ok: true });
      });
      const response = await request(app, 'GET', '/probe-cors');
      assert.equal(response.status, 200);
      assert.equal(response.headers['access-control-allow-origin'], undefined);
    } finally {
      if (previous === undefined) {
        delete process.env.CORS_ORIGIN;
      } else {
        process.env.CORS_ORIGIN = previous;
      }
    }
  });

  it('sends Access-Control-Allow-Origin when CORS_ORIGIN is set', async () => {
    const previous = process.env.CORS_ORIGIN;
    process.env.CORS_ORIGIN = 'https://editor.example';
    try {
      const app = createApp(createDependencies());
      const apiRouter = app.locals.apiRouter as express.Router;
      apiRouter.get('/probe-cors', (_req, res) => {
        res.status(200).json({ ok: true });
      });
      const response = await request(app, 'GET', '/probe-cors');
      assert.equal(response.headers['access-control-allow-origin'], 'https://editor.example');
    } finally {
      if (previous === undefined) {
        delete process.env.CORS_ORIGIN;
      } else {
        process.env.CORS_ORIGIN = previous;
      }
    }
  });

  it('does not register /api/armies; registers GET /api/catalog when routes are wired', async () => {
    const deps = createDependencies();
    const bare = createApp(deps);
    const armiesOnBare = await request(bare, 'GET', '/api/armies');
    assert.equal(armiesOnBare.status, 404);

    const routed = createRoutedApp(deps);
    const catalog = await request(routed, 'GET', '/api/catalog');
    const armiesOnRouted = await request(routed, 'GET', '/api/armies');
    assert.equal(catalog.status, 200);
    assert.equal(armiesOnRouted.status, 404);
  });
});

describe('repository workspace wiring', () => {
  it('ignores node_modules/, coverage/, and server/dist/ in .gitignore', () => {
    const gitignore = readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');
    assert.match(gitignore, /node_modules\//);
    assert.match(gitignore, /coverage\//);
    assert.match(gitignore, /server\/dist\//);
  });

  it('composes root npm test from shared, client, and server workspaces', () => {
    const rootPkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
      scripts: { test: string };
    };
    assert.equal(
      rootPkg.scripts.test,
      'npm run test --workspace @fb/shared && npm run test --workspace @fb/client && npm run test --workspace @fb/server',
    );
  });

  it('references shared, client, server, and tsconfig.node once in root tsconfig', () => {
    const tsconfig = JSON.parse(readFileSync(path.join(repoRoot, 'tsconfig.json'), 'utf8')) as {
      references: { path: string }[];
    };
    assert.deepEqual(tsconfig.references, [
      { path: './shared' },
      { path: './client' },
      { path: './server' },
      { path: './tsconfig.node.json' },
    ]);
  });
});