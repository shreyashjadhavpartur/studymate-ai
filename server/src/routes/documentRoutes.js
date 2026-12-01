import { Router } from 'express';
import {
  listDocuments,
  getDocument,
  uploadDocument,
  deleteDocument,
  summarizeDocument,
} from '../controllers/documentController.js';
import { protect } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();
router.use(protect); // every route below requires login

router.get('/', listDocuments);
router.post('/', aiLimiter, upload.single('file'), uploadDocument);
router.get('/:id', getDocument);
router.delete('/:id', deleteDocument);
router.post('/:id/summary', aiLimiter, summarizeDocument);

export default router;
