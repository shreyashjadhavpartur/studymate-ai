import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    documentTitle: String,
    chunkIndex: Number,
    snippet: String,
    score: Number,
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: [sourceSchema],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// A conversation scoped to one or more of the user's documents.
const chatSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New chat', maxlength: 100 },
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    messages: [messageSchema],
  },
  { timestamps: true }
);

export const ChatSession = mongoose.model('ChatSession', chatSessionSchema);
