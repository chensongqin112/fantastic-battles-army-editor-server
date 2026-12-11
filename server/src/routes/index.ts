import type { Router } from 'express';
import express from 'express';

import type { Dependencies } from '../dependencies.js';
import { createApp as buildApp } from '../create-app.js';
import { registerArmiesRoutes } from './armies.js';

export function registerRoutes(router: Router, deps: Dependencies): void {
  router.get('/api/catalog', (_req, res) => {
    res.status(200).json(deps.catalog);
  });
  registerArmiesRoutes(router, deps);
}

export function createRoutedApp(deps: Dependencies): express.Express {
  const app = buildApp(deps);
  registerRoutes(app.locals.apiRouter as Router, deps);
  return app;
}