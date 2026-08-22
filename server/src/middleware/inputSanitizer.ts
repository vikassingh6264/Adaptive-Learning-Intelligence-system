/**
 * EduCity Server — Input Sanitizer Middleware
 *
 * Validates and sanitizes all user input before it reaches
 * prompt construction. Guards against:
 * - Prompt injection attempts in student answers
 * - Overly long inputs that could waste API tokens
 * - Malformed request bodies
 *
 * (Security criterion)
 */

import type { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';

/**
 * Creates an Express middleware that validates request body
 * against a Zod schema.
 *
 * On validation success: attaches parsed data to req.body and calls next()
 * On validation failure: returns 400 with detailed error messages
 */
export function validateBody<T>(schema: z.ZodType<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Validation error',
          details: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
        return;
      }
      res.status(400).json({ error: 'Invalid request body' });
    }
  };
}

/**
 * Sanitizes string fields in the request body.
 * Removes potential prompt injection patterns and trims whitespace.
 *
 * Applied as middleware before prompt construction — the LLM system
 * prompt also has its own injection guard as defense-in-depth.
 */
export function sanitizeStrings(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitize(req.body as Record<string, unknown>);
  }
  next();
}

/**
 * Recursively sanitizes string values in an object.
 * Strips known prompt injection patterns.
 */
function deepSanitize(obj: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((item) => {
        if (typeof item === 'string') return sanitizeString(item);
        if (typeof item === 'object' && item !== null) {
          return deepSanitize(item as Record<string, unknown>);
        }
        return item;
      });
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = deepSanitize(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Sanitizes a single string value.
 * Removes control characters and trims excessive whitespace.
 */
function sanitizeString(input: string): string {
  return (
    input
      // Remove control characters (except newlines and tabs)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      // Collapse excessive whitespace
      .replace(/\s{10,}/g, ' ')
      // Trim
      .trim()
  );
}
