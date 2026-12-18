import type { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from './create-app.js';
import { createDependencies, type Dependencies } from './dependencies.js';
import { registerRoutes } from './routes/index.js';

export function createServerApp(deps: Dependencies) {
  const app = createApp(deps);
  registerRoutes(app.locals.apiRouter as Router, deps);
  return app;
}

const deps = createDependencies();
export const app = createServerApp(deps);

// Unset PORT is 3001. PORT=0 binds an ephemeral port.

function listenPort(): number {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') {
    return 3001;
  }
  if (raw === '0') {
    return 0;
  }
  return Number.parseInt(raw, 10);
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(entry);
}

if (isMainModule()) {
  const port = listenPort();
  const server = app.listen(port);
  // A listen callback also receives bind errors, so handle `error` on its own.
  server.on('error', (err: NodeJS.ErrnoException) => {
    console.error(err.message);
    process.exitCode = 1;
  });
  server.on('listening', () => {
    const address = server.address();
    let bound = port;
    if (address !== null && typeof address === 'object') {
      bound = address.port;
    }
    console.log(`listening ${bound}`);
  });
}