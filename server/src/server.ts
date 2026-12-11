import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDependencies } from './dependencies.js';
import { createRoutedApp } from './routes/index.js';

const deps = createDependencies();
export const app = createRoutedApp(deps);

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
  const server = app.listen(port, () => {
    const address = server.address();
    let bound = port;
    if (address !== null && typeof address === 'object') {
      bound = address.port;
    }
    console.log(`listening ${bound}`);
  });
}