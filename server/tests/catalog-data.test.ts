import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

describe('server data', () => {
  it('catalog.json has a string version', () => {
    const doc = JSON.parse(readFileSync('data/catalog.json', 'utf8'));
    assert.equal(typeof doc.version, 'string');
  });
});