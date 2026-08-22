/**
 * EduCity Server — Groq API Client
 *
 * Singleton client for Groq's OpenAI-compatible API.
 * Includes resilient model failover and JSON retry/repair loops.
 *
 * All LLM calls in the application go through this module —
 * the frontend never contacts the LLM directly (Security criterion).
 */

import Groq from 'groq-sdk';
import { z } from 'zod';

// ─── Client Initialization ─────────────────────────────────────────────────────

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const CANDIDATE_MODELS = [
  process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  'groq/compound-mini',
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
];

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GroqCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

/** Error thrown when Groq fails to return valid JSON after retry */
export class GroqValidationError extends Error {
  constructor(
    message: string,
    public readonly lastResponse: string,
  ) {
    super(message);
    this.name = 'GroqValidationError';
  }
}

// ─── Core Functions ─────────────────────────────────────────────────────────────

/**
 * Helper to execute completion with model failover and backoff
 */
export async function groqComplete(
  options: GroqCompletionOptions,
): Promise<string> {
  const {
    messages,
    temperature = 0.7,
    maxTokens = 4096,
    jsonMode = false,
  } = options;

  let lastError: unknown = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await groq.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(jsonMode && { response_format: { type: 'json_object' } }),
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        return content;
      }
    } catch (err: unknown) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[GroqClient] Model ${model} failed (${errMsg}). Trying fallback if available...`);
      // Short backoff on 429 rate limit
      if (errMsg.includes('429') || errMsg.includes('Rate limit')) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
  }

  throw lastError || new Error('All Groq candidate models failed');
}

/**
 * Makes a streaming chat completion call to Groq API.
 * Returns an async iterable of text chunks for SSE streaming.
 */
export async function* groqStream(
  options: Omit<GroqCompletionOptions, 'jsonMode'>,
): AsyncGenerator<string> {
  const { messages, temperature = 0.7, maxTokens = 4096 } = options;

  let stream = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      stream = await groq.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
      });
      break;
    } catch (err: unknown) {
      console.warn(`[GroqClient Stream] Model ${model} failed. Trying fallback...`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  if (!stream) {
    throw new Error('Failed to initiate Groq stream across candidate models');
  }

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      yield content;
    }
  }
}

/**
 * Makes a Groq API call and validates the response against a Zod schema.
 */
export async function groqCompleteWithSchema<T>(
  options: GroqCompletionOptions,
  schema: z.ZodType<T>,
): Promise<T> {
  // First attempt
  const rawResponse = await groqComplete({ ...options, jsonMode: true });

  try {
    const parsed: unknown = JSON.parse(rawResponse);
    return schema.parse(parsed);
  } catch (_firstError) {
    console.warn(
      '[GroqClient] First attempt failed validation, retrying with correction prompt...',
    );

    // Retry with corrective follow-up
    const correctionMessages: ChatMessage[] = [
      ...options.messages,
      { role: 'assistant', content: rawResponse },
      {
        role: 'user',
        content:
          'Your last response was not valid JSON or did not match the required schema. ' +
          'Please return ONLY the valid JSON object with no additional text, ' +
          'markdown fences, or preamble. Follow the exact schema requested in the original prompt.',
      },
    ];

    const retryResponse = await groqComplete({
      ...options,
      messages: correctionMessages,
      jsonMode: true,
    });

    try {
      const parsed: unknown = JSON.parse(retryResponse);
      return schema.parse(parsed);
    } catch (_secondError) {
      throw new GroqValidationError(
        'Failed to get valid JSON from Groq after retry',
        retryResponse.substring(0, 500),
      );
    }
  }
}
