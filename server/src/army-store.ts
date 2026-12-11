// JSON file of saved armies. The browser copy stays in the editor.

import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ArmyDocument } from '@fb/shared';

import { HttpError } from './http-error.js';

export interface ArmyRecord {
  id: string;
  army: ArmyDocument;
}

interface ArmiesFile {
  armies: ArmyRecord[];
}

function armiesFilePath(): string {
  if (process.env.ARMIES_FILE) {
    return process.env.ARMIES_FILE;
  }
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, '../data/armies.json');
}

function readArmies(filePath: string): ArmiesFile {
  const raw = readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as ArmiesFile;
}

function writeArmies(filePath: string, doc: ArmiesFile): void {
  writeFileSync(filePath, `${JSON.stringify(doc)}\n`, 'utf8');
}

export interface ArmyStore {
  get(id: string): ArmyRecord | undefined;
  insert(army: ArmyDocument): ArmyRecord;
  replace(id: string, army: ArmyDocument): ArmyRecord;
}

export function createArmyStore(filePath?: string): ArmyStore {
  const path = filePath ?? armiesFilePath();

  return {
    get(id: string): ArmyRecord | undefined {
      const doc = readArmies(path);
      return doc.armies.find((record) => record.id === id);
    },

    insert(army: ArmyDocument): ArmyRecord {
      const doc = readArmies(path);
      const record: ArmyRecord = { id: randomUUID(), army };
      doc.armies.push(record);
      writeArmies(path, doc);
      return record;
    },

    replace(id: string, army: ArmyDocument): ArmyRecord {
      const doc = readArmies(path);
      const index = doc.armies.findIndex((record) => record.id === id);
      if (index === -1) {
        throw new HttpError(404, 'not found');
      }
      const record: ArmyRecord = { id, army };
      doc.armies[index] = record;
      writeArmies(path, doc);
      return record;
    },
  };
}