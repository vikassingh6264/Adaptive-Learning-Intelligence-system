/**
 * EduCity Server — Rate Limiter Middleware
 *
 * Rate-limits API routes to prevent abuse and control API costs.
 * Different limits for different endpoint types.
 * (Security criterion)
 */

import rateLimit from 'express-rate-limit';

/**
 * General rate limiter for LLM endpoints.
 * 30 requests per minute per IP — generous for a single student,
 * protective against abuse.
 */
export const llmRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please wait a moment before trying again.',
    retryAfter: 60,
  },
});

/**
 * Stricter rate limiter for curriculum generation.
 * This is an expensive operation — limit to 5 per minute.
 */
export const curriculumRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Curriculum generation is rate-limited. Please wait before generating another curriculum.',
    retryAfter: 60,
  },
});
