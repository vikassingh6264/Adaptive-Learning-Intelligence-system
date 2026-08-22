/**
 * EduCity Server — LLM Routes
 *
 * Express router for all LLM-powered endpoints.
 * Every route:
 * 1. Validates input via Zod middleware
 * 2. Sanitizes strings
 * 3. Builds structured prompts
 * 4. Calls Groq through the secure client
 * 5. Returns typed responses
 *
 * CACHING POLICY:
 * - /generate-curriculum: cached per (subject, gradeLevel)
 * - /stream-explanation: cached per (conceptId, gradeLevel, style)
 * - /generate-assessment: NEVER cached (fresh every request)
 * - /generate-feedback: NEVER cached (answer-specific)
 * - /generate-remediation: NEVER cached (fresh perspective each time)
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { validateBody, sanitizeStrings } from '../middleware/inputSanitizer.js';
import { llmRateLimiter, curriculumRateLimiter } from '../middleware/rateLimiter.js';
import { groqCompleteWithSchema, groqStream, GroqValidationError } from '../services/groqClient.js';
import {
  buildCurriculumPrompt,
  buildExplanationPrompt,
  buildAssessmentPrompt,
  buildFeedbackPrompt,
  buildRemediationPrompt,
} from '../services/promptBuilder.js';
import { explanationCache, curriculumCache, ResponseCache } from '../services/responseCache.js';
import {
  GenerateCurriculumSchema,
  GenerateExplanationSchema,
  GenerateAssessmentSchema,
  GenerateFeedbackSchema,
  GenerateRemediationSchema,
} from '../types.js';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeStrings);

// ─── Zod schemas for LLM response validation ───────────────────────────────────

const CurriculumResponseSchema = z.object({
  theme: z.object({
    name: z.string(),
    buildingEmojis: z.object({
      school: z.string(),
      library: z.string(),
      lab: z.string(),
      tower: z.string(),
      plant: z.string(),
    }),
  }),
  topics: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      concepts: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          prerequisites: z.array(z.string()),
          buildingType: z.enum(['school', 'library', 'lab', 'tower', 'plant']),
        }),
      ),
    }),
  ),
});

const AssessmentResponseSchema = z.object({
  questions: z.array(
    z.object({
      id: z.string(),
      type: z.enum(['mcq', 'fill-in-blank', 'short-scenario']),
      question: z.string(),
      options: z.array(z.string()).optional(),
      correctAnswer: z.string(),
      difficulty: z.enum(['easy', 'medium', 'hard']),
      hint: z.string().optional(),
    }),
  ),
});

const FeedbackResponseSchema = z.object({
  feedback: z.string(),
  encouragement: z.string(),
  explanation: z.string(),
  suggestion: z.string(),
});

const RemediationResponseSchema = z.object({
  explanation: z.string(),
  keyPoints: z.array(z.string()),
  practiceHint: z.string(),
});

// ─── Routes ─────────────────────────────────────────────────────────────────────

/**
 * POST /api/llm/generate-curriculum
 * Generates a subject → topic → concept tree.
 * CACHED per (subject, gradeLevel).
 */
router.post(
  '/generate-curriculum',
  curriculumRateLimiter,
  validateBody(GenerateCurriculumSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as z.infer<typeof GenerateCurriculumSchema>;
      const cacheKey = ResponseCache.key(body.subject.toLowerCase(), body.gradeLevel);

      // Check cache
      const cached = curriculumCache.get(cacheKey);
      if (cached) {
        res.json(JSON.parse(cached));
        return;
      }

      const messages = buildCurriculumPrompt(body);
      const result = await groqCompleteWithSchema(
        { messages, temperature: 0.8, maxTokens: 4096 },
        CurriculumResponseSchema,
      );

      // Cache the result
      curriculumCache.set(cacheKey, JSON.stringify(result));

      res.json(result);
    } catch (error) {
      handleLLMError(error, res);
    }
  },
);

/**
 * GET /api/llm/stream-explanation
 * SSE streaming endpoint for concept explanations.
 * Real chunked streaming from Groq — text appears word-by-word.
 * CACHED — if a cached explanation exists, sends it as a single chunk.
 */
router.get(
  '/stream-explanation',
  llmRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Parse query params
      const parsed = GenerateExplanationSchema.safeParse({
        conceptTitle: req.query.conceptTitle,
        conceptId: req.query.conceptId,
        gradeLevel: Number(req.query.gradeLevel),
        explanationStyle: req.query.explanationStyle || 'standard',
        recentPerformance: req.query.recentPerformance
          ? JSON.parse(req.query.recentPerformance as string)
          : [],
      });

      if (!parsed.success) {
        res.status(400).json({
          error: 'Validation error',
          details: parsed.error.errors,
        });
        return;
      }

      const body = parsed.data;
      const cacheKey = ResponseCache.key(
        body.conceptId,
        body.gradeLevel,
        body.explanationStyle,
      );

      // Set up SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });

      // Check cache — send as single chunk if cached
      const cached = explanationCache.get(cacheKey);
      if (cached) {
        res.write(`data: ${JSON.stringify({ text: cached, done: false })}\n\n`);
        res.write(`data: ${JSON.stringify({ text: '', done: true })}\n\n`);
        res.end();
        return;
      }

      // Stream from Groq
      const messages = buildExplanationPrompt(body);
      let fullText = '';

      for await (const chunk of groqStream({
        messages,
        temperature: 0.7,
        maxTokens: 2048,
      })) {
        fullText += chunk;
        res.write(`data: ${JSON.stringify({ text: chunk, done: false })}\n\n`);
      }

      // Cache the complete explanation
      explanationCache.set(cacheKey, fullText);

      // Send done signal
      res.write(`data: ${JSON.stringify({ text: '', done: true })}\n\n`);
      res.end();
    } catch (error) {
      // For SSE, send error as event
      const message =
        error instanceof Error ? error.message : 'Unknown error';
      res.write(
        `data: ${JSON.stringify({ error: message, done: true })}\n\n`,
      );
      res.end();
    }
  },
);

/**
 * POST /api/llm/generate-assessment
 * Generates mixed-format assessment questions.
 * NEVER CACHED — always fresh per request.
 */
router.post(
  '/generate-assessment',
  llmRateLimiter,
  validateBody(GenerateAssessmentSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as z.infer<typeof GenerateAssessmentSchema>;
      const messages = buildAssessmentPrompt(body);
      const result = await groqCompleteWithSchema(
        { messages, temperature: 0.9, maxTokens: 4096 },
        AssessmentResponseSchema,
      );

      res.json(result);
    } catch (error) {
      handleLLMError(error, res);
    }
  },
);

/**
 * POST /api/llm/generate-feedback
 * Generates per-answer feedback.
 * NEVER CACHED — always specific to the student's actual answer.
 */
router.post(
  '/generate-feedback',
  llmRateLimiter,
  validateBody(GenerateFeedbackSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as z.infer<typeof GenerateFeedbackSchema>;
      const messages = buildFeedbackPrompt(body);
      const result = await groqCompleteWithSchema(
        { messages, temperature: 0.7, maxTokens: 1024 },
        FeedbackResponseSchema,
      );

      res.json(result);
    } catch (error) {
      handleLLMError(error, res);
    }
  },
);

/**
 * POST /api/llm/generate-remediation
 * Generates repair quest content for decayed concepts.
 * NEVER CACHED — always provides a fresh perspective.
 */
router.post(
  '/generate-remediation',
  llmRateLimiter,
  validateBody(GenerateRemediationSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as z.infer<typeof GenerateRemediationSchema>;
      const messages = buildRemediationPrompt(body);
      const result = await groqCompleteWithSchema(
        { messages, temperature: 0.8, maxTokens: 2048 },
        RemediationResponseSchema,
      );

      res.json(result);
    } catch (error) {
      handleLLMError(error, res);
    }
  },
);

// ─── Error Handler ──────────────────────────────────────────────────────────────

function handleLLMError(error: unknown, res: Response): void {
  console.error('[LLM Route Error]', error);

  if (error instanceof GroqValidationError) {
    res.status(502).json({
      error: 'The AI returned an invalid response. Please try again.',
      retryable: true,
    });
    return;
  }

  if (error instanceof Error) {
    if (error.message.includes('rate_limit') || error.message.includes('429')) {
      res.status(429).json({
        error: 'AI service is busy. Please wait a moment and try again.',
        retryable: true,
      });
      return;
    }

    res.status(500).json({
      error: 'An error occurred while generating content. Please try again.',
      retryable: true,
    });
    return;
  }

  res.status(500).json({
    error: 'An unexpected error occurred.',
    retryable: true,
  });
}

export default router;
