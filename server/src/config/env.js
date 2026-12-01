// Loads variables from server/.env (built into Node >= 20.12, no dotenv needed)
// and exposes one typed config object for the rest of the app.
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch {
  // No .env file: fine in production, where variables come from the host.
}

const required = ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  console.error('Copy server/.env.example to server/.env and fill them in.');
  process.exit(1);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  geminiApiKey: process.env.GEMINI_API_KEY,
  // "gemini-flash-latest" always points at Google's newest Flash model.
  // Pin a version (e.g. gemini-3.6-flash) if you want stable behaviour.
  chatModel: process.env.GEMINI_CHAT_MODEL || 'gemini-flash-latest',
  // Tried in order when the main model is overloaded (503) or out of quota (429).
  chatFallbackModels: (process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-flash-lite-latest')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean),
  embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2',
  embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS) || 768,

  // true  -> use MongoDB Atlas Vector Search ($vectorSearch)
  // false -> compute cosine similarity in Node (works with any MongoDB)
  useAtlasVectorSearch: process.env.USE_ATLAS_VECTOR_SEARCH === 'true',
};
