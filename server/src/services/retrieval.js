import mongoose from 'mongoose';
import { Chunk } from '../models/Chunk.js';
import { env } from '../config/env.js';
import { cosineSimilarity } from '../utils/vector.js';

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * Finds the `k` chunks whose meaning is closest to the question.
 *
 * Two strategies, chosen by USE_ATLAS_VECTOR_SEARCH:
 *  - Atlas Vector Search: the database does an approximate nearest-neighbour
 *    search on an index. Scales to millions of chunks.
 *  - In-memory: load this user's chunks for the selected documents and
 *    compute cosine similarity in Node. Simple, works on any MongoDB,
 *    and is fast enough for a few thousand chunks.
 */
export async function findRelevantChunks({ userId, documentIds, queryEmbedding, k = 5 }) {
  const userObjectId = toObjectId(userId);
  const docObjectIds = documentIds.map(toObjectId);

  if (env.useAtlasVectorSearch) {
    return Chunk.aggregate([
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector: queryEmbedding,
          numCandidates: k * 20,
          limit: k,
          filter: { user: userObjectId, document: { $in: docObjectIds } },
        },
      },
      {
        $project: { text: 1, index: 1, document: 1, score: { $meta: 'vectorSearchScore' } },
      },
    ]);
  }

  const chunks = await Chunk.find({ user: userObjectId, document: { $in: docObjectIds } })
    .select('text index document embedding')
    .lean();

  return chunks
    .map(({ embedding, ...chunk }) => ({
      ...chunk,
      score: cosineSimilarity(queryEmbedding, embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/**
 * Returns up to `maxChars` of a document's text, sampled evenly from
 * beginning to end, so quizzes and summaries cover the whole document
 * even when it's too long to send in full.
 */
export async function getDocumentText(documentId, maxChars = 60000) {
  const chunks = await Chunk.find({ document: documentId }).sort({ index: 1 }).select('text').lean();
  const total = chunks.reduce((sum, c) => sum + c.text.length, 0);
  if (total <= maxChars) return chunks.map((c) => c.text).join('\n\n');

  const step = total / maxChars;
  const picked = [];
  let used = 0;
  for (let i = 0; i < chunks.length && used < maxChars; i += step) {
    const text = chunks[Math.floor(i)].text;
    picked.push(text);
    used += text.length;
  }
  return picked.join('\n\n');
}
