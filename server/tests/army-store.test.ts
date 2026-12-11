import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { ArmyDocument } from '@fb/shared';

import { createArmyStore } from '../src/army-store.js';
import { HttpError } from '../src/http-error.js';

const sampleArmy = (): ArmyDocument => ({
  schemaVersion: 1,
  catalogVersion: '1.2',
  name: 'Test army',
  pointsLimit: 1000,
  racialTropeId: null,
  strategyIds: [],
  entries: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'character',
      name: 'Warlord',
      profileId: 'warlord',
      traitIds: [],
      relicId: null,
      companyCount: 1,
      spells: [],
    },
  ],
});

function tempStoreFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'fb-armies-'));
  const file = join(dir, 'armies.json');
  writeFileSync(file, '{"armies":[]}\n', 'utf8');
  return file;
}

describe('army store', () => {
  it('ships armies.json as an empty armies list', () => {
    const raw = readFileSync('data/armies.json', 'utf8');
    assert.equal(raw.trim(), '{"armies": []}');
  });

  it('documents the JSON armies file in source', () => {
    const sourcePath = fileURLToPath(new URL('../src/army-store.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.match(
      source,
      /JSON file of saved armies\. The browser copy stays in the editor\./,
    );
  });

  it('does not validate armies or read the catalog file', () => {
    const sourcePath = fileURLToPath(new URL('../src/army-store.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.doesNotMatch(source, /\bparseArmyDocument\b/);
    assert.doesNotMatch(source, /\bresolveArmy\b/);
    assert.doesNotMatch(source, /catalog\.json/);
  });

  it('get returns undefined for an unknown id', () => {
    const store = createArmyStore(tempStoreFile());
    assert.equal(store.get('missing-id'), undefined);
  });

  it('insert assigns an id via randomUUID and get returns the record', () => {
    const file = tempStoreFile();
    const store = createArmyStore(file);
    const army = sampleArmy();
    const first = store.insert(army);
    const second = store.insert({ ...army, name: 'Second army' });

    assert.match(
      first.id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    assert.notEqual(first.id, second.id);

    const loaded = store.get(first.id);
    assert.deepEqual(loaded, first);
  });

  it('replace updates the army at an existing id', () => {
    const file = tempStoreFile();
    const store = createArmyStore(file);
    const inserted = store.insert(sampleArmy());
    const updatedArmy = { ...inserted.army, name: 'Updated army' };
    const replaced = store.replace(inserted.id, updatedArmy);

    assert.equal(replaced.id, inserted.id);
    assert.equal(replaced.army.name, 'Updated army');
    assert.deepEqual(store.get(inserted.id)?.army, updatedArmy);
  });

  it('replace throws HttpError for an unknown id', () => {
    const store = createArmyStore(tempStoreFile());
    assert.throws(
      () => store.replace('missing-id', sampleArmy()),
      (err: unknown) => {
        assert.ok(err instanceof HttpError);
        assert.equal(err.status, 404);
        assert.equal(err.message, 'not found');
        return true;
      },
    );
  });
});