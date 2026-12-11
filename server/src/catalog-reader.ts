// The only catalog file. The editor loads this document from the API.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Catalog } from '@fb/shared';

export function catalogFilePath(): string {
  if (process.env.CATALOG_FILE) {
    return process.env.CATALOG_FILE;
  }
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, '../data/catalog.json');
}

export function readCatalog(filePath: string = catalogFilePath()): Catalog {
  const raw = readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as Catalog;
}