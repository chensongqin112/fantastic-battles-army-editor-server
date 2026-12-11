import type { RequestHandler } from 'express';

export const corsMiddleware: RequestHandler = (_req, res, next) => {
  const origin = process.env.CORS_ORIGIN;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  next();
};