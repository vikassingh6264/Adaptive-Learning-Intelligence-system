/**
 * EduCity Server — Shared Type Definitions
 *
 * Types for API request/response shapes between frontend and backend.
 * These mirror the engine types where needed but are specific to
 * the HTTP API contract.
 */

import { z } from 'zod';

// ─── Request Schemas (Zod — for runtime validation) ────────────────────────────

export const GenerateCurriculumSchema = z.object({
  subject: z.string().min(1).max(100),
  gradeLevel: z.number().int().min(1).max(12),
});

export const GenerateExplanationSchema = z.object({
  conceptTitle: z.string().min(1).max(200),
  conceptId: z.string().min(1),
  gradeLevel: z.number().int().min(1).max(12),
  explanationStyle: z.enum(['simplified', 'standard', 'advanced']).default('standard'),
  recentPerformance: z.array(z.object({
    isCorrect: z.boolean(),
    difficulty: z.enum(['easy', 'medium', 'hard']),
  })).max(5).default([]),
});

export const GenerateAssessmentSchema = z.object({
  conceptTitle: z.string().min(1).max(200),
  conceptId: z.string().min(1),
  gradeLevel: z.number().int().min(1).max(12),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  masteryScore: z.number().min(0).max(100).default(0),
  questionCount: z.number().int().min(3).max(5).default(4),
  recentPerformance: z.array(z.object({
    isCorrect: z.boolean(),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    studentAnswer: z.string().optional(),
  })).max(5).default([]),
});

export const GenerateFeedbackSchema = z.object({
  conceptTitle: z.string().min(1).max(200),
  gradeLevel: z.number().int().min(1).max(12),
  question: z.string().min(1),
  correctAnswer: z.string().min(1),
  studentAnswer: z.string().min(0).max(1000),
  isCorrect: z.boolean(),
  questionType: z.enum(['mcq', 'fill-in-blank', 'short-scenario']),
});

export const GenerateRemediationSchema = z.object({
  conceptTitle: z.string().min(1).max(200),
  conceptId: z.string().min(1),
  gradeLevel: z.number().int().min(1).max(12),
  previousMasteryScore: z.number().min(0).max(100),
  weakAreas: z.array(z.string()).default([]),
});

// ─── Response Types ─────────────────────────────────────────────────────────────

export type GenerateCurriculumRequest = z.infer<typeof GenerateCurriculumSchema>;
export type GenerateExplanationRequest = z.infer<typeof GenerateExplanationSchema>;
export type GenerateAssessmentRequest = z.infer<typeof GenerateAssessmentSchema>;
export type GenerateFeedbackRequest = z.infer<typeof GenerateFeedbackSchema>;
export type GenerateRemediationRequest = z.infer<typeof GenerateRemediationSchema>;

/** Curriculum response from LLM */
export interface CurriculumResponse {
  theme: {
    name: string;
    buildingEmojis: Record<'school' | 'library' | 'lab' | 'tower' | 'plant', string>;
  };
  topics: Array<{
    id: string;
    title: string;
    concepts: Array<{
      id: string;
      title: string;
      prerequisites: string[];
      buildingType: string;
    }>;
  }>;
}

/** Assessment response from LLM */
export interface AssessmentResponse {
  questions: Array<{
    id: string;
    type: 'mcq' | 'fill-in-blank' | 'short-scenario';
    question: string;
    options?: string[];
    correctAnswer: string;
    difficulty: 'easy' | 'medium' | 'hard';
    hint?: string;
  }>;
}

/** Feedback response from LLM */
export interface FeedbackResponse {
  feedback: string;
  encouragement: string;
  explanation: string;
  suggestion: string;
}

/** Remediation response from LLM */
export interface RemediationResponse {
  explanation: string;
  keyPoints: string[];
  practiceHint: string;
}
