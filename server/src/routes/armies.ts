import type { Router } from 'express';
import { ZodError } from 'zod';

import { parseArmyDocument, resolveArmy } from '@fb/shared';

import type { Dependencies } from '../dependencies.js';
import { HttpError } from '../http-error.js';

export function registerArmiesRoutes(router: Router, deps: Dependencies): void {
  router.post('/api/armies', (req, res) => {
    let army;
    try {
      army = parseArmyDocument(req.body);
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ error: 'invalid army' });
        return;
      }
      throw err;
    }

    const resolved = resolveArmy(army, deps.catalog);
    const errorIssues = resolved.issues.filter((issue) => issue.level === 'error');
    if (errorIssues.length > 0) {
      res.status(422).json({
        error: 'invalid army',
        issues: errorIssues.map((issue) => issue.message),
      });
      return;
    }

    const record = deps.store.insert(army);
    res.status(201).json({ id: record.id });
  });

  router.get('/api/armies/:id', (req, res) => {
    const record = deps.store.get(req.params.id);
    if (record === undefined) {
      res.status(404).json({ error: 'not found' });
      return;
    }
    res.status(200).json(record.army);
  });

  router.put('/api/armies/:id', (req, res) => {
    let army;
    try {
      army = parseArmyDocument(req.body);
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ error: 'invalid army' });
        return;
      }
      throw err;
    }

    const resolved = resolveArmy(army, deps.catalog);
    const errorIssues = resolved.issues.filter((issue) => issue.level === 'error');
    if (errorIssues.length > 0) {
      res.status(422).json({
        error: 'invalid army',
        issues: errorIssues.map((issue) => issue.message),
      });
      return;
    }

    try {
      const record = deps.store.replace(req.params.id, army);
      res.status(200).json(record.army);
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) {
        res.status(404).json({ error: 'not found' });
        return;
      }
      throw err;
    }
  });
}