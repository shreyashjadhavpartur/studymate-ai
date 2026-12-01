import rateLimit from 'express-rate-limit';

// Stops password guessing on login/register.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
});

// Protects the Gemini quota (and your bill) from one user spamming AI calls.
// Used after `protect`, so we can limit per logged-in user instead of per IP.
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { message: 'You are sending requests too fast. Wait a minute and try again.' },
});
