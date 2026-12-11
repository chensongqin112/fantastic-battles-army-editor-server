// Composition root. Routes receive this object.

import { createArmyStore, type ArmyStore } from './army-store.js';

export interface Dependencies {
  store: ArmyStore;
}

export interface CreateDependenciesOptions {
  store?: ArmyStore;
}

export function createDependencies(options: CreateDependenciesOptions = {}): Dependencies {
  const store = options.store ?? createArmyStore();
  return { store };
}