// Composition root. Routes receive this object.

import type { Catalog } from '@fb/shared';

import { createArmyStore, type ArmyStore } from './army-store.js';
import { readCatalog } from './catalog-reader.js';

export interface Dependencies {
  store: ArmyStore;
  catalog: Catalog;
}

export interface CreateDependenciesOptions {
  store?: ArmyStore;
  catalog?: Catalog;
}

export function createDependencies(options: CreateDependenciesOptions = {}): Dependencies {
  const store = options.store ?? createArmyStore();
  const catalog = options.catalog ?? readCatalog();
  return { store, catalog };
}