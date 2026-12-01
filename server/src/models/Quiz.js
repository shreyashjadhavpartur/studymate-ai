import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  options: { type: [String], required: true },
  correctIndex: { type: Number, required: true },
  explanation: { type: String },
});

const attemptSchema = new mongoose.Schema(
  {
    answers: [Number], // selected option index per question (-1 = skipped)
    score: Number,
    total: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const quizSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    title: { type: String, required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questions: [questionSchema],
    attempts: [attemptSchema],
  },
  { timestamps: true }
);

export const Quiz = mongoose.model('Quiz', quizSchema);
