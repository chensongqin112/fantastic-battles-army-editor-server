import assert from 'node:assert/strict';
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const serverRoot = path.join(repoRoot, 'server');
const bundlePath = path.join(serverRoot, 'dist/server.js');
const distDir = path.join(serverRoot, 'dist');
const buildScript = path.join(serverRoot, 'esbuild.config.mjs');

async function buildBundle(): Promise<void> {
  const { status, stderr } = await runNode(buildScript, [], {});
  assert.equal(status, 0, stderr);
}

function runNode(
  script: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd: repoRoot,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

async function startBundledServer(
  env: NodeJS.ProcessEnv,
): Promise<{ port: number; child: ChildProcess; stop: () => Promise<void> }> {
  const child = spawn(process.execPath, [bundlePath], {
    cwd: repoRoot,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const port = await new Promise<number>((resolve, reject) => {
    let buf = '';
    const timeout = setTimeout(() => {
      reject(new Error(`server did not log listening line: ${buf}`));
    }, 10_000);
    child.stdout?.on('data', (chunk: Buffer) => {
      buf += chunk.toString();
      const match = buf.match(/listening (\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(Number(match[1]));
      }
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      buf += chunk.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
    child.on('exit', (code) => {
      if (!buf.match(/listening (\d+)/)) {
        clearTimeout(timeout);
        reject(new Error(`server exited ${code}: ${buf}`));
      }
    });
  });
  return {
    port,
    child,
    stop: () =>
      new Promise((resolve, reject) => {
        child.once('exit', () => resolve());
        child.once('error', reject);
        child.kill();
      }),
  };
}

describe('bundled server', () => {
  it('documents listen PORT behavior in server source', () => {
    const sourcePath = fileURLToPath(new URL('../src/server.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.match(source, /Unset PORT is 3001\. PORT=0 binds an ephemeral port\./);
  });

  it('esbuild produces server/dist/server.js without embedding catalog.json or .d.ts emit', async () => {
    await buildBundle();
    assert.ok(readFileSync(bundlePath, 'utf8').length > 0);
    const bundle = readFileSync(bundlePath, 'utf8');
    assert.match(bundle, /express/);
    assert.doesNotMatch(bundle, /"Mage-lord"/);
    assert.doesNotMatch(bundle, /catalog\.json":\s*\{/);
    for (const name of readdirSync(distDir)) {
      assert.equal(name.endsWith('.d.ts'), false, `unexpected declaration emit: ${name}`);
    }
  });

  it('a taken port exits non-zero and does not log listening', async () => {
    await buildBundle();
    const holder = await startBundledServer({ PORT: '0' });
    try {
      const failed = await runNode(bundlePath, [], { PORT: String(holder.port) });
      assert.notEqual(failed.status, 0);
      assert.doesNotMatch(failed.stdout, /listening /);
      assert.match(failed.stderr, /EADDRINUSE/);
    } finally {
      await holder.stop();
    }
  });

  it('node server/dist/server.js listens with PORT unset on 3001 and PORT=0 on an ephemeral port', async () => {
    await buildBundle();

    const env = { ...process.env };
    delete env.PORT;
    const defaultServer = await startBundledServer(env);
    try {
      assert.equal(defaultServer.port, 3001);
    } finally {
      await defaultServer.stop();
    }

    const ephemeral = await startBundledServer({ PORT: '0' });
    try {
      assert.ok(ephemeral.port > 0);
    } finally {
      await ephemeral.stop();
    }
  });

  it('GET /api/catalog on the bundled server reads catalog from disk', async () => {
    await buildBundle();

    const dir = mkdtempSync(path.join(tmpdir(), 'fb-bundled-catalog-'));
    const catalogFile = path.join(dir, 'catalog.json');
    writeFileSync(
      catalogFile,
      JSON.stringify({
        version: '9.9',
        characters: [],
        companies: [],
        traits: [],
        relics: [],
        strategies: [],
        limits: { maxStrategies: 1 },
      }),
      'utf8',
    );

    const server = await startBundledServer({ PORT: '0', CATALOG_FILE: catalogFile });
    try {
      const response = await fetch(`http://127.0.0.1:${server.port}/api/catalog`);
      assert.equal(response.status, 200);
      const json = (await response.json()) as { version: string };
      assert.equal(json.version, '9.9');
    } finally {
      await server.stop();
    }
  });
});