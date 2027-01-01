
import path from 'node:path';
import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import { env } from './config/env';
import auth from './routes/auth';
import entries from './routes/entries';
import admin from './routes/admin';
import events from './routes/events';
import support from './routes/support';
import { AppError } from './utils/http';

export const app = express();

// Middleware
app.use(
  helmet(),
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  }),
  express.json({ limit: '3mb' }),
  cookieParser()
);

// Health Check API
app.get('/api/v1/health', (_req, res) => {
  res.json({ success: true });
});

// API Routes
app.use('/api/v1/auth', auth);
app.use('/api/v1', admin);
app.use('/api/v1', support);
app.use('/api/v1/events', events);
app.use('/api/v1/events/:eventId', entries);

// Serve React Frontend in Production
if (env.NODE_ENV === 'production') {
  const frontendDist = path.resolve(
    __dirname,
    '../../frontend/dist'
  );

  app.use(express.static(frontendDist));

  // React Router fallback
  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}
// Error Handler
const onError: ErrorRequestHandler = (
  err,
  _req,
  res,
  _next
) => {
  const [status, code, message] =
    err instanceof AppError
      ? [err.status, err.code, err.message]
      : err instanceof ZodError
      ? [
          400,
          'VALIDATION',
          err.issues
            .map(i => `${i.path.join('.')}: ${i.message}`)
            .join('; '),
        ]
      : err.code === 11000
      ? [409, 'DUPLICATE', 'This record already exists']
      : err.type === 'entity.parse.failed'
      ? [400, 'BAD_JSON', 'Invalid JSON']
      : [500, 'SERVER_ERROR', 'Something went wrong'];

  if (status === 500) {
    console.error(err);
  }

  res.status(status as number).json({
    success: false,
    error: { code, message },
  });
};

app.use(onError);
