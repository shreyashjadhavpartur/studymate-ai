import { Router } from 'express';
import {
  listChats,
  createChat,
  getChat,
  deleteChat,
  sendMessage,
  createChatSchema,
  messageSchema,
} from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();
router.use(protect);

router.get('/', listChats);
router.post('/', validate(createChatSchema), createChat);
router.get('/:id', getChat);
router.delete('/:id', deleteChat);
router.post('/:id/messages', aiLimiter, validate(messageSchema), sendMessage);

export default router;
