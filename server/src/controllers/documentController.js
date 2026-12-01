import path from 'node:path';
import { Document } from '../models/Document.js';
import { Chunk } from '../models/Chunk.js';
import { ChatSession } from '../models/ChatSession.js';
import { Quiz } from '../models/Quiz.js';
import { FlashcardDeck } from '../models/FlashcardDeck.js';
import { ApiError } from '../utils/ApiError.js';
import { findOwned } from '../utils/findOwned.js';
import { processDocument } from '../services/documentProcessor.js';
import { getDocumentText } from '../services/retrieval.js';
import { generateSummary } from '../services/studyAI.js';

export async function listDocuments(req, res) {
  const documents = await Document.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ documents });
}

export async function getDocument(req, res) {
  const document = await findOwned(Document, req.params.id, req.user._id, 'Document');
  res.json({ document });
}

export async function uploadDocument(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose a file to upload');

  const { originalname, mimetype, size, buffer } = req.file;
  const title = (req.body.title || path.parse(originalname).name).trim().slice(0, 150);

  const document = await Document.create({
    user: req.user._id,
    title,
    originalName: originalname,
    mimeType: mimetype,
    size,
  });

  // Respond immediately with status "processing"; the heavy work
  // (text extraction + embeddings) continues in the background.
  res.status(202).json({ document });
  processDocument(document, buffer).catch((err) => console.error(err));
}

export async function deleteDocument(req, res) {
  const document = await findOwned(Document, req.params.id, req.user._id, 'Document');

  // Remove everything that was generated from this document.
  await Promise.all([
    Chunk.deleteMany({ document: document._id }),
    Quiz.deleteMany({ document: document._id }),
    FlashcardDeck.deleteMany({ document: document._id }),
    ChatSession.updateMany({ user: req.user._id }, { $pull: { documents: document._id } }),
  ]);
  await document.deleteOne();

  res.json({ message: 'Document deleted' });
}

export async function summarizeDocument(req, res) {
  const document = await findOwned(Document, req.params.id, req.user._id, 'Document');
  if (document.status !== 'ready') throw ApiError.badRequest('This document is still being processed');

  const text = await getDocumentText(document._id);
  const { summary, keyTopics } = await generateSummary(text);

  document.summary = summary;
  document.keyTopics = keyTopics;
  await document.save();

  res.json({ document });
}
