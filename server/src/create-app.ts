import express from 'express';

import type { Dependencies } from './dependencies.js';
import { corsMiddleware } from './middleware/cors-middleware.js';
import { errorMiddleware } from './middleware/error-middleware.js';

export function createApp(deps: Dependencies): express.Express {
  const app = express();
  const apiRouter = express.Router();
  app.locals.deps = deps;
  app.locals.apiRouter = apiRouter;
  app.use(corsMiddleware);
  app.use(express.json());
  app.use(apiRouter);
  app.use(errorMiddleware);
  return app;
}