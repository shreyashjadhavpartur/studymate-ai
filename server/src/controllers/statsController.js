import { Document } from '../models/Document.js';
import { ChatSession } from '../models/ChatSession.js';
import { Quiz } from '../models/Quiz.js';
import { FlashcardDeck } from '../models/FlashcardDeck.js';

// Numbers for the dashboard, fetched in parallel.
export async function getStats(req, res) {
  const user = req.user._id;

  const [documents, chats, quizzes, decks, quizAgg, recentAttempts] = await Promise.all([
    Document.countDocuments({ user }),
    ChatSession.countDocuments({ user }),
    Quiz.countDocuments({ user }),
    FlashcardDeck.countDocuments({ user }),
    // Aggregation pipeline: flatten every attempt, then average the percentages.
    Quiz.aggregate([
      { $match: { user } },
      { $unwind: '$attempts' },
      {
        $group: {
          _id: null,
          attempts: { $sum: 1 },
          averageScore: { $avg: { $divide: ['$attempts.score', '$attempts.total'] } },
        },
      },
    ]),
    Quiz.aggregate([
      { $match: { user } },
      { $unwind: '$attempts' },
      { $sort: { 'attempts.createdAt': -1 } },
      { $limit: 5 },
      {
        $project: {
          title: 1,
          score: '$attempts.score',
          total: '$attempts.total',
          createdAt: '$attempts.createdAt',
        },
      },
    ]),
  ]);

  res.json({
    documents,
    chats,
    quizzes,
    decks,
    quizAttempts: quizAgg[0]?.attempts ?? 0,
    averageScore: quizAgg[0] ? Math.round(quizAgg[0].averageScore * 100) : null,
    recentAttempts,
  });
}
