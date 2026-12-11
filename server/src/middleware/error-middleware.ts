import type { ErrorRequestHandler } from 'express';

import { HttpError } from '../http-error.js';

function isInvalidJsonError(err: unknown): boolean {
  if (err instanceof SyntaxError) {
    return true;
  }
  if (typeof err === 'object' && err !== null && 'type' in err) {
    return (err as { type: string }).type === 'entity.parse.failed';
  }
  return false;
}

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (isInvalidJsonError(err)) {
    res.status(400).json({ error: 'invalid json' });
    return;
  }
  res.status(500).json({ error: 'internal error' });
};