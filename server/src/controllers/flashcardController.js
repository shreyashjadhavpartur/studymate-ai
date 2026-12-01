import { z } from 'zod';
import { FlashcardDeck } from '../models/FlashcardDeck.js';
import { Document } from '../models/Document.js';
import { ApiError } from '../utils/ApiError.js';
import { findOwned } from '../utils/findOwned.js';
import { getDocumentText } from '../services/retrieval.js';
import { generateFlashcards } from '../services/studyAI.js';

export const createDeckSchema = z.object({
  documentId: z.string().min(1, 'Pick a document'),
  count: z.coerce.number().int().min(5).max(30).default(12),
});

export async function listDecks(req, res) {
  const decks = await FlashcardDeck.find({ user: req.user._id })
    .populate('document', 'title')
    .sort({ createdAt: -1 });

  res.json({
    decks: decks.map((d) => ({
      _id: d._id,
      title: d.title,
      document: d.document,
      cardCount: d.cards.length,
      createdAt: d.createdAt,
    })),
  });
}

export async function createDeck(req, res) {
  const { documentId, count } = req.body;
  const document = await findOwned(Document, documentId, req.user._id, 'Document');
  if (document.status !== 'ready') throw ApiError.badRequest('This document is still being processed');

  const text = await getDocumentText(document._id);
  const generated = await generateFlashcards(text, { count });
  if (generated.cards.length === 0) {
    throw new ApiError(502, 'The AI could not create flashcards from this document. Try again.');
  }

  const deck = await FlashcardDeck.create({
    user: req.user._id,
    document: document._id,
    title: generated.title || `${document.title} flashcards`,
    cards: generated.cards,
  });
  await deck.populate('document', 'title');
  res.status(201).json({ deck });
}

export async function getDeck(req, res) {
  const deck = await findOwned(FlashcardDeck, req.params.id, req.user._id, 'Deck');
  await deck.populate('document', 'title');
  res.json({ deck });
}

export async function deleteDeck(req, res) {
  const deck = await findOwned(FlashcardDeck, req.params.id, req.user._id, 'Deck');
  await deck.deleteOne();
  res.json({ message: 'Deck deleted' });
}
