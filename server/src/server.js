import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';
import { createLogger } from './utils/logger.js';

const log = createLogger('server');

try {
  await connectDB();
  app.listen(env.port, () => {
    log.info(`StudyMate API running on http://localhost:${env.port}`);
    log.info(`Chat model: ${env.chatModel} | fallbacks: ${env.chatFallbackModels.join(', ') || 'none'} | embeddings: ${env.embeddingModel}`);
  });
} catch (err) {
  log.error('Failed to start server:', err.message);
  if (/bad auth|authentication failed/i.test(err.message)) {
    log.error('MongoDB rejected the username/password in MONGODB_URI (server/.env).');
  }
  process.exit(1);
}

// Last-resort logging so nothing fails silently.
process.on('unhandledRejection', (reason) => log.error('Unhandled promise rejection:', reason));
process.on('uncaughtException', (err) => log.error('Uncaught exception:', err));
