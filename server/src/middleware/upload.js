import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_TYPES = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md',
};

// Files are kept in memory (not on disk): we only need the buffer long
// enough to extract its text, then it is discarded.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    // Some browsers send .md files as application/octet-stream
    if (file.originalname.toLowerCase().endsWith('.md')) file.mimetype = 'text/markdown';

    if (ALLOWED_TYPES[file.mimetype]) cb(null, true);
    else cb(ApiError.badRequest('Only PDF, TXT and MD files are supported'));
  },
});
