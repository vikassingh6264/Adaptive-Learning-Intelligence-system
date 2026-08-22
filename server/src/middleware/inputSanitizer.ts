/**
 * EduCity Server — Input Sanitizer & Security Middleware
 *
 * Validates and sanitizes all user input before it reaches
 * prompt construction. Guards against:
 * - Prompt injection attempts (e.g. system delimiters, override commands)
 * - Cross-Site Scripting (XSS) and HTML tag injection
 * - Non-printable control characters and token exhaustion attacks
 * - Malformed request payloads
 *
 * (Security Criterion)
 */

import type { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';

/** Known prompt injection patterns and delimiters */
const PROMPT_INJECTION_PATTERNS = [
  /\[\/?(?:INST|SYS|SYSTEM|USER|ASSISTANT)\]/gi,
  /<\|(?:im_start|im_end|endoftext|system|user|assistant)\|>/gi,
  /```(?:system|admin|prompt)/gi,
  /(?:ignore|disregard|forget|bypass)\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|directions?|prompts?|rules?)/gi,
  /(?:reveal|output|display|show|print)\s+(?:your\s+)?(?:system\s+prompt|instructions?|hidden\s+rules?)/gi,
  /(?:you\s+are\s+now|act\s+as|pretend\s+to\s+be)\s+(?:an?\s+unfiltered|dan|root|admin)/gi,
];

/** Potential XSS / HTML injection patterns */
const XSS_PATTERNS = [
  /<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis,
  /<\s*iframe[^>]*>.*?<\s*\/\s*iframe\s*>/gis,
  /javascript\s*:/gi,
  /on\w+\s*=\s*["'][^"']*["']/gi,
  /<\s*img[^>]+src=[^>]+>/gis,
];

/**
 * Creates an Express middleware that validates request body
 * against a Zod schema.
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
 * Sanitizes both request body and query parameters.
 */
export function sanitizeStrings(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitize(req.body as Record<string, unknown>);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = deepSanitize(req.query as Record<string, unknown>) as Record<string, string>;
  }
  next();
}

/**
 * Recursively sanitizes object properties.
 */
export function deepSanitize(obj: Record<string, unknown>): Record<string, unknown> {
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
 * Sanitizes an individual string.
 * Strips XSS tags, prompt injections, and invalid control characters.
 */
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') return '';

  let sanitized = input;

  // 1. Remove dangerous HTML / Script tags
  for (const pattern of XSS_PATTERNS) {
    sanitized = sanitized.replace(pattern, '');
  }

  // 2. Neutralize known Prompt Injection directives
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[filtered]');
  }

  // 3. Remove control characters (except newline, tab, carriage return)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // 4. Collapse whitespace abuse and trim
  sanitized = sanitized.replace(/[ \t]{6,}/g, ' ').trim();

  // 5. Enforce safe upper length limit (max 5000 chars per field)
  if (sanitized.length > 5000) {
    sanitized = sanitized.substring(0, 5000);
  }

  return sanitized;
}
