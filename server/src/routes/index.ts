import type { Router } from 'express';

import type { Dependencies } from '../dependencies.js';
import { registerArmiesRoutes } from './armies.js';
import { registerCatalogRoutes } from './catalog.js';

export function registerRoutes(router: Router, deps: Dependencies): void {
  registerCatalogRoutes(router, deps);
  registerArmiesRoutes(router, deps);
}
