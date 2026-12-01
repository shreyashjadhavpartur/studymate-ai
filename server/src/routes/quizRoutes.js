import { Router } from 'express';
import {
  listQuizzes,
  createQuiz,
  getQuiz,
  submitAttempt,
  deleteQuiz,
  createQuizSchema,
  attemptSchema,
} from '../controllers/quizController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();
router.use(protect);

router.get('/', listQuizzes);
router.post('/', aiLimiter, validate(createQuizSchema), createQuiz);
router.get('/:id', getQuiz);
router.post('/:id/attempts', validate(attemptSchema), submitAttempt);
router.delete('/:id', deleteQuiz);

export default router;
