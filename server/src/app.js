import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import { env } from './config/env.js';
import { protect } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import flashcardRoutes from './routes/flashcardRoutes.js';
import { getStats } from './controllers/statsController.js';

const app = express();

// ---- Global middleware ----
app.set('trust proxy', 1); // correct client IPs behind Render/Railway proxies
app.use(helmet()); // secure HTTP headers
app.use(cors({ origin: env.clientUrl, credentials: true })); // allow cookies from the React app
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
if (!env.isProd) app.use(morgan('dev'));

// ---- API routes ----
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/flashcards', flashcardRoutes);
app.get('/api/stats', protect, getStats);
app.use('/api', notFound);

// ---- Serve the built React app in production (one server, one URL) ----
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (env.isProd && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // Any non-API GET returns index.html so React Router can handle the URL.
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

export default app;
