import { Document } from '../models/Document.js';
import { Chunk } from '../models/Chunk.js';
import { extractText } from './textExtractor.js';
import { chunkText } from './chunker.js';
import { embedTexts } from './gemini.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('documents');

const MAX_CHUNKS = 400; // ~400k characters, keeps free-tier embedding usage sane

/**
 * The ingestion pipeline. Runs in the background after the upload request
 * has already returned, so the user isn't stuck waiting:
 *
 *   file -> extract text -> split into chunks -> embed each chunk -> save
 *
 * The client polls the document's `status` until it becomes "ready".
 */
export async function processDocument(doc, buffer) {
  const started = Date.now();
  log.info(`Processing "${doc.title}" (${doc._id}, ${doc.mimeType}, ${buffer.length} bytes)`);
  try {
    const { text, pageCount } = await extractText(buffer, doc.mimeType);
    log.info(`Extracted ${text.length} chars from ${pageCount ?? '?'} page(s)`);
    if (text.trim().length < 50) {
      throw new Error('No readable text found. Scanned (image-only) PDFs are not supported.');
    }

    const all = chunkText(text);
    const pieces = all.slice(0, MAX_CHUNKS);
    if (all.length > MAX_CHUNKS) log.warn(`Document has ${all.length} chunks; only the first ${MAX_CHUNKS} are used`);
    const embeddings = await embedTexts(pieces, { kind: 'document', title: doc.title });

    // The user may have deleted the document while we were embedding.
    if (!(await Document.exists({ _id: doc._id }))) return;

    await Chunk.insertMany(
      pieces.map((piece, i) => ({
        user: doc.user,
        document: doc._id,
        index: i,
        text: piece,
        embedding: embeddings[i],
      }))
    );

    await Document.updateOne(
      { _id: doc._id },
      { status: 'ready', pageCount, charCount: text.length, chunkCount: pieces.length }
    );
    log.info(`"${doc.title}" ready: ${pieces.length} chunks in ${Date.now() - started}ms`);
  } catch (err) {
    log.error(`Processing failed for "${doc.title}" (${doc._id}):`, err);
    await Chunk.deleteMany({ document: doc._id });
    await Document.updateOne({ _id: doc._id }, { status: 'failed', error: err.message });
  }
}
