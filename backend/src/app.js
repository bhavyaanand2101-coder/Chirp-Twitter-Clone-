import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const isOriginAllowed = (origin, cb) => {
  if (
    !origin ||
    origin === env.clientUrl ||
    /^https:\/\/chrip-ce1f8\.(web\.app|firebaseapp\.com)$/.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  ) {
    return cb(null, true);
  }
  return cb(new Error('Not allowed by CORS'));
};

const app = express();
app.disable('x-powered-by');

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: isOriginAllowed,
  credentials: true
}));

app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: true, limit: '64kb' }));
app.use(cookieParser());

// Serve uploaded media files with cross-origin access
app.use('/uploads', express.static(path.resolve('uploads')));

// Tiered rate limiters
app.use('/api', rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
