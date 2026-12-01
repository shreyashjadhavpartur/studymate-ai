import mongoose from 'mongoose';

// One uploaded file (PDF / TXT / MD). The file itself is not stored:
// we keep its extracted text as Chunks, which is all the AI features need.
const documentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    status: {
      type: String,
      enum: ['processing', 'ready', 'failed'],
      default: 'processing',
    },
    error: { type: String },
    pageCount: { type: Number, default: 0 },
    charCount: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 0 },
    summary: { type: String },
    keyTopics: [{ type: String }],
  },
  { timestamps: true }
);

export const Document = mongoose.model('Document', documentSchema);
