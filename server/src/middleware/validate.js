import { ApiError } from '../utils/ApiError.js';

// validate(schema) checks req.body against a Zod schema and replaces it
// with the parsed (trimmed, defaulted, type-safe) result.
export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
    throw ApiError.badRequest(message);
  }
  req.body = result.data;
  next();
};
