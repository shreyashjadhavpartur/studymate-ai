import mongoose from 'mongoose';

// A ~1000-character piece of a document plus its embedding vector.
// Retrieval (the "R" in RAG) searches these vectors for the pieces
// most similar to the user's question.
const chunkSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
  index: { type: Number, required: true }, // position inside the document
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
});

chunkSchema.index({ document: 1, index: 1 });
chunkSchema.index({ user: 1, document: 1 });

export const Chunk = mongoose.model('Chunk', chunkSchema);
