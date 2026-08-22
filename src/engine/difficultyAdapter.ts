/**
 * EduCity Engine — Difficulty Adapter
 *
 * Pure functions for adapting question difficulty and explanation style
 * based on student performance patterns. The adaptation *parameters*
 * are computed here; the actual content at each level is generated
 * live by the LLM, never pulled from a static bank.
 *
 * Rules:
 * - 2+ consecutive incorrect → simpler style + easier questions
 * - 2+ consecutive correct → advanced style + harder questions + skip-ahead offer
 * - Otherwise → maintain current level
 */

import {
  type AttemptResult,
  type DifficultyLevel,
  type ExplanationStyle,
  ENGINE_CONFIG,
} from './types';

/** Analysis result for a streak of attempts */
export interface StreakAnalysis {
  readonly consecutiveCorrect: number;
  readonly consecutiveIncorrect: number;
  readonly overallAccuracy: number;
}

/**
 * Analyzes recent attempts to determine consecutive streaks.
 * Attempts are sorted by timestamp (most recent first) to find the
 * current streak direction.
 *
 * @param recentAttempts - Array of recent attempt results
 * @returns Streak analysis with consecutive counts and overall accuracy
 */
export function analyzeStreak(
  recentAttempts: readonly AttemptResult[],
): StreakAnalysis {
  if (recentAttempts.length === 0) {
    return { consecutiveCorrect: 0, consecutiveIncorrect: 0, overallAccuracy: 0 };
  }

  const sorted = [...recentAttempts].sort((a, b) => b.timestamp - a.timestamp);

  let consecutiveCorrect = 0;
  let consecutiveIncorrect = 0;

  // Count consecutive correct from most recent
  for (const attempt of sorted) {
    if (attempt.isCorrect) {
      consecutiveCorrect++;
    } else {
      break;
    }
  }

  // If not on a correct streak, count consecutive incorrect
  if (consecutiveCorrect === 0) {
    for (const attempt of sorted) {
      if (!attempt.isCorrect) {
        consecutiveIncorrect++;
      } else {
        break;
      }
    }
  }

  const correctCount = sorted.filter((a) => a.isCorrect).length;
  const overallAccuracy = correctCount / sorted.length;

  return { consecutiveCorrect, consecutiveIncorrect, overallAccuracy };
}

/**
 * Determines the next difficulty level based on recent performance.
 *
 * Adjusts one step at a time (never jumps easy → hard directly)
 * to prevent jarring difficulty spikes.
 *
 * @param recentAttempts - Recent attempt results
 * @param currentDifficulty - Current difficulty level (default: 'medium')
 * @returns Recommended next difficulty level
 */
export function getNextDifficulty(
  recentAttempts: readonly AttemptResult[],
  currentDifficulty: DifficultyLevel = 'medium',
): DifficultyLevel {
  const { consecutiveCorrect, consecutiveIncorrect } =
    analyzeStreak(recentAttempts);

  if (
    consecutiveIncorrect >= ENGINE_CONFIG.CONSECUTIVE_STRUGGLES_THRESHOLD
  ) {
    switch (currentDifficulty) {
      case 'hard':
        return 'medium';
      case 'medium':
        return 'easy';
      case 'easy':
        return 'easy';
    }
  }

  if (
    consecutiveCorrect >= ENGINE_CONFIG.CONSECUTIVE_MASTERIES_THRESHOLD
  ) {
    switch (currentDifficulty) {
      case 'easy':
        return 'medium';
      case 'medium':
        return 'hard';
      case 'hard':
        return 'hard';
    }
  }

  return currentDifficulty;
}

/**
 * Determines the explanation style based on recent performance.
 *
 * - Struggling → simplified (shorter sentences, more analogies, visual descriptions)
 * - Strong → advanced (more technical depth, faster pacing)
 * - Default → standard
 *
 * @param recentAttempts - Recent attempt results
 * @returns Recommended explanation style
 */
export function getExplanationStyle(
  recentAttempts: readonly AttemptResult[],
): ExplanationStyle {
  if (recentAttempts.length === 0) return 'standard';

  const { consecutiveIncorrect, consecutiveCorrect, overallAccuracy } =
    analyzeStreak(recentAttempts);

  if (
    consecutiveIncorrect >= ENGINE_CONFIG.CONSECUTIVE_STRUGGLES_THRESHOLD ||
    overallAccuracy < 0.3
  ) {
    return 'simplified';
  }

  if (
    consecutiveCorrect >= ENGINE_CONFIG.CONSECUTIVE_MASTERIES_THRESHOLD &&
    overallAccuracy > 0.8
  ) {
    return 'advanced';
  }

  return 'standard';
}

/**
 * Determines whether to offer a skip-ahead option.
 * Only offered when student demonstrates strong consecutive mastery
 * AND their overall score is already at mastery threshold.
 *
 * @param recentAttempts - Recent attempt results
 * @param currentMasteryScore - Current mastery score for the concept
 * @returns True if skip-ahead should be offered
 */
export function shouldOfferSkipAhead(
  recentAttempts: readonly AttemptResult[],
  currentMasteryScore: number,
): boolean {
  const { consecutiveCorrect } = analyzeStreak(recentAttempts);
  return (
    consecutiveCorrect >= ENGINE_CONFIG.CONSECUTIVE_MASTERIES_THRESHOLD &&
    currentMasteryScore >= ENGINE_CONFIG.MASTERY_THRESHOLD
  );
}
