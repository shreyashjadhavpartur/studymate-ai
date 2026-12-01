import mongoose from 'mongoose';

const flashcardDeckSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    title: { type: String, required: true },
    cards: [
      {
        front: { type: String, required: true },
        back: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

export const FlashcardDeck = mongoose.model('FlashcardDeck', flashcardDeckSchema);
