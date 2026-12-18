import type { Router } from 'express';

import type { Dependencies } from '../dependencies.js';

export function registerCatalogRoutes(router: Router, deps: Dependencies): void {
  router.get('/api/catalog', (_req, res) => {
    res.status(200).json(deps.catalog);
  });
}
