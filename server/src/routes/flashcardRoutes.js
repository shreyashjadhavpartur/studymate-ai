import { Router } from 'express';
import {
  listDecks,
  createDeck,
  getDeck,
  deleteDeck,
  createDeckSchema,
} from '../controllers/flashcardController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();
router.use(protect);

router.get('/', listDecks);
router.post('/', aiLimiter, validate(createDeckSchema), createDeck);
router.get('/:id', getDeck);
router.delete('/:id', deleteDeck);

export default router;
