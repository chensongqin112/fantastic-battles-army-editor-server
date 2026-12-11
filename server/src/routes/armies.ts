import type { Router } from 'express';
import { ZodError } from 'zod';

import { parseArmyDocument, resolveArmy } from '@fb/shared';

import type { Dependencies } from '../dependencies.js';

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
}