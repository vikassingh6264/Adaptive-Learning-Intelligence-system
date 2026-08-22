/**
 * EduCity Client — LLM API Client
 *
 * Typed fetch wrappers for each /api/llm/* endpoint.
 * Handles loading states, errors, retries, and debouncing.
 *
 * The frontend NEVER calls the LLM directly — all requests
 * go through the Express backend proxy.
 */

import type { DifficultyLevel, ExplanationStyle, QuestionType } from '../engine/types';

const API_BASE = '/api/llm';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface CurriculumTopicResponse {
  id: string;
  title: string;
  concepts: Array<{
    id: string;
    title: string;
    prerequisites: string[];
    buildingType: string;
  }>;
}

export interface CurriculumResponse {
  theme: {
    name: string;
    buildingEmojis: Record<'school' | 'library' | 'lab' | 'tower' | 'plant', string>;
  };
  topics: CurriculumTopicResponse[];
}

export interface AssessmentQuestionResponse {
  id: string;
  type: QuestionType;
  question: string;
  options?: string[];
  correctAnswer: string;
  difficulty: DifficultyLevel;
  hint?: string;
}

export interface AssessmentResponse {
  questions: AssessmentQuestionResponse[];
}

export interface FeedbackResponse {
  feedback: string;
  encouragement: string;
  explanation: string;
  suggestion: string;
}

export interface RemediationResponse {
  explanation: string;
  keyPoints: string[];
  practiceHint: string;
}

export interface ApiError {
  error: string;
  retryable?: boolean;
  details?: Array<{ field: string; message: string }>;
}

// ─── Core Fetch Wrapper ─────────────────────────────────────────────────────────

async function apiPost<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error: ApiError = await response.json().catch(() => ({
      error: `HTTP ${response.status}: ${response.statusText}`,
    }));
    throw new LLMApiError(error.error, response.status, error.retryable ?? false);
  }

  return response.json() as Promise<T>;
}

// ─── Error Class ────────────────────────────────────────────────────────────────

export class LLMApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'LLMApiError';
  }
}

// ─── API Functions ──────────────────────────────────────────────────────────────

/**
 * Generates a curriculum tree for a subject and grade level.
 */
export async function generateCurriculum(
  subject: string,
  gradeLevel: number,
): Promise<CurriculumResponse> {
  return apiPost<CurriculumResponse>('/generate-curriculum', {
    subject,
    gradeLevel,
  });
}

/**
 * Streams a concept explanation via SSE.
 * Returns an object with handlers for text chunks and completion.
 */
export function streamExplanation(params: {
  conceptTitle: string;
  conceptId: string;
  gradeLevel: number;
  explanationStyle?: ExplanationStyle;
  recentPerformance?: Array<{ isCorrect: boolean; difficulty: DifficultyLevel }>;
}): {
  onChunk: (callback: (text: string) => void) => void;
  onDone: (callback: (fullText: string) => void) => void;
  onError: (callback: (error: string) => void) => void;
  abort: () => void;
  start: () => void;
} {
  const abortController = new AbortController();
  let chunkCallback: ((text: string) => void) | null = null;
  let doneCallback: ((fullText: string) => void) | null = null;
  let errorCallback: ((error: string) => void) | null = null;

  const queryParams = new URLSearchParams({
    conceptTitle: params.conceptTitle,
    conceptId: params.conceptId,
    gradeLevel: String(params.gradeLevel),
    explanationStyle: params.explanationStyle || 'standard',
    ...(params.recentPerformance && {
      recentPerformance: JSON.stringify(params.recentPerformance),
    }),
  });

  const start = () => {
    fetch(`${API_BASE}/stream-explanation?${queryParams}`, {
      signal: abortController.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');

        const decoder = new TextDecoder();
        let fullText = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6)) as {
                  text?: string;
                  error?: string;
                  done: boolean;
                };

                if (data.error) {
                  errorCallback?.(data.error);
                  return;
                }

                if (data.text) {
                  fullText += data.text;
                  chunkCallback?.(data.text);
                }

                if (data.done) {
                  doneCallback?.(fullText);
                  return;
                }
              } catch {
                // Skip malformed SSE data
              }
            }
          }
        }

        // Stream ended without done signal
        if (fullText) {
          doneCallback?.(fullText);
        }
      })
      .catch((error: Error) => {
        if (error.name !== 'AbortError') {
          errorCallback?.(error.message);
        }
      });
  };

  return {
    onChunk: (cb) => { chunkCallback = cb; },
    onDone: (cb) => { doneCallback = cb; },
    onError: (cb) => { errorCallback = cb; },
    abort: () => abortController.abort(),
    start,
  };
}

/**
 * Generates assessment questions for a concept.
 * NEVER cached — always fresh.
 */
export async function generateAssessment(params: {
  conceptTitle: string;
  conceptId: string;
  gradeLevel: number;
  difficulty?: DifficultyLevel;
  masteryScore?: number;
  questionCount?: number;
  recentPerformance?: Array<{
    isCorrect: boolean;
    difficulty: DifficultyLevel;
    studentAnswer?: string;
  }>;
}): Promise<AssessmentResponse> {
  return apiPost<AssessmentResponse>('/generate-assessment', params);
}

/**
 * Generates feedback for a specific student answer.
 * NEVER cached — always answer-specific.
 */
export async function generateFeedback(params: {
  conceptTitle: string;
  gradeLevel: number;
  question: string;
  correctAnswer: string;
  studentAnswer: string;
  isCorrect: boolean;
  questionType: QuestionType;
}): Promise<FeedbackResponse> {
  return apiPost<FeedbackResponse>('/generate-feedback', params);
}

/**
 * Generates remediation content for a decayed concept.
 * NEVER cached — always fresh perspective.
 */
export async function generateRemediation(params: {
  conceptTitle: string;
  conceptId: string;
  gradeLevel: number;
  previousMasteryScore: number;
  weakAreas?: string[];
}): Promise<RemediationResponse> {
  return apiPost<RemediationResponse>('/generate-remediation', params);
}
