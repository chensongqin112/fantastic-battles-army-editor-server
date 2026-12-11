import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { HttpError } from '../src/http-error.js';

describe('HttpError', () => {
  it('extends Error and exposes status and message for a non-500 status', () => {
    const err = new HttpError(404, 'not found');
    assert.ok(err instanceof Error);
    assert.ok(err instanceof HttpError);
    assert.equal(err.status, 404);
    assert.equal(err.message, 'not found');
  });

  it('does not import express', () => {
    const sourcePath = fileURLToPath(new URL('../src/http-error.ts', import.meta.url));
    const source = readFileSync(sourcePath, 'utf8');
    assert.doesNotMatch(source, /\bexpress\b/);
  });
});