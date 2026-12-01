import { z } from 'zod';
import { Quiz } from '../models/Quiz.js';
import { Document } from '../models/Document.js';
import { ApiError } from '../utils/ApiError.js';
import { findOwned } from '../utils/findOwned.js';
import { getDocumentText } from '../services/retrieval.js';
import { generateQuiz } from '../services/studyAI.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('quiz');

export const createQuizSchema = z.object({
  documentId: z.string().min(1, 'Pick a document'),
  numQuestions: z.coerce.number().int().min(3).max(20).default(10),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const attemptSchema = z.object({
  answers: z.array(z.number().int().min(-1).max(3)),
});

// Answers and explanations are hidden until the quiz is submitted,
// so they can't be read from the network tab while taking it.
function toPublicQuiz(quiz) {
  return {
    _id: quiz._id,
    title: quiz.title,
    difficulty: quiz.difficulty,
    document: quiz.document,
    createdAt: quiz.createdAt,
    questions: quiz.questions.map(({ _id, question, options }) => ({ _id, question, options })),
    attempts: quiz.attempts.map(({ score, total, createdAt }) => ({ score, total, createdAt })),
  };
}

export async function listQuizzes(req, res) {
  const quizzes = await Quiz.find({ user: req.user._id })
    .populate('document', 'title')
    .sort({ createdAt: -1 });

  res.json({
    quizzes: quizzes.map((q) => {
      const scores = q.attempts.map((a) => Math.round((a.score / a.total) * 100));
      return {
        _id: q._id,
        title: q.title,
        difficulty: q.difficulty,
        document: q.document,
        questionCount: q.questions.length,
        attemptCount: q.attempts.length,
        bestScore: scores.length ? Math.max(...scores) : null,
        createdAt: q.createdAt,
      };
    }),
  });
}

export async function createQuiz(req, res) {
  const { documentId, numQuestions, difficulty } = req.body;
  const document = await findOwned(Document, documentId, req.user._id, 'Document');
  if (document.status !== 'ready') throw ApiError.badRequest('This document is still being processed');

  const text = await getDocumentText(document._id);
  log.info(`Creating ${difficulty} quiz (${numQuestions} q) from "${document.title}" (${text.length} chars)`);
  const generated = await generateQuiz(text, { numQuestions, difficulty });
  log.info(`Quiz generated with ${generated.questions.length} valid question(s)`);
  if (generated.questions.length === 0) {
    throw new ApiError(502, 'The AI could not create questions from this document. Try again.');
  }

  const quiz = await Quiz.create({
    user: req.user._id,
    document: document._id,
    title: generated.title || `${document.title} quiz`,
    difficulty,
    questions: generated.questions,
  });
  await quiz.populate('document', 'title');
  res.status(201).json({ quiz: toPublicQuiz(quiz) });
}

export async function getQuiz(req, res) {
  const quiz = await findOwned(Quiz, req.params.id, req.user._id, 'Quiz');
  await quiz.populate('document', 'title');
  res.json({ quiz: toPublicQuiz(quiz) });
}

// Grading happens on the server, which is the only place that knows the answers.
export async function submitAttempt(req, res) {
  const quiz = await findOwned(Quiz, req.params.id, req.user._id, 'Quiz');
  const { answers } = req.body;
  if (answers.length !== quiz.questions.length) {
    throw ApiError.badRequest(`Expected ${quiz.questions.length} answers`);
  }

  const results = quiz.questions.map((q, i) => ({
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    selected: answers[i],
    isCorrect: answers[i] === q.correctIndex,
  }));
  const score = results.filter((r) => r.isCorrect).length;

  quiz.attempts.push({ answers, score, total: quiz.questions.length });
  await quiz.save();

  res.json({ score, total: quiz.questions.length, results });
}

export async function deleteQuiz(req, res) {
  const quiz = await findOwned(Quiz, req.params.id, req.user._id, 'Quiz');
  await quiz.deleteOne();
  res.json({ message: 'Quiz deleted' });
}
