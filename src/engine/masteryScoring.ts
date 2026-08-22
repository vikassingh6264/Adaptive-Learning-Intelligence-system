/**
 * EduCity Engine — Mastery Scoring
 *
 * Pure functions for calculating mastery scores from attempt results.
 * Fully unit-testable, no side effects, no API calls — just math.
 *
 * Scoring formula:
 *   score = weighted_average(correctness × difficultyMultiplier × recencyWeight)
 *   final = blend(attemptScore, existingScore)
 */

import {
  type AttemptResult,
  type DifficultyLevel,
  type ConceptStatus,
  ENGINE_CONFIG,
} from './types';

/**
 * Maps difficulty level to a numeric multiplier.
 * Harder questions contribute more to the mastery score when answered correctly.
 */
export function difficultyMultiplier(difficulty: DifficultyLevel): number {
  switch (difficulty) {
    case 'easy':
      return 0.7;
    case 'medium':
      return 1.0;
    case 'hard':
      return 1.3;
  }
}

/**
 * Calculates recency weight for an attempt.
 * More recent attempts (higher index) count more heavily.
 *
 * @param index - Position in the sorted attempts array (0 = oldest)
 * @param total - Total number of attempts
 * @returns Weight between 0.5 and 1.0
 */
export function recencyWeight(index: number, total: number): number {
  if (total <= 1) return 1;
  const normalized = index / (total - 1);
  return 0.5 + 0.5 * normalized;
}

/**
 * Calculates a new mastery score based on recent attempt results.
 *
 * The formula blends the new performance-based score with the existing
 * score for stability — preventing wild swings from a single bad attempt.
 *
 * @param attempts - Recent attempt results, sorted oldest-first
 * @param currentScore - Current mastery score (0-100)
 * @returns New mastery score clamped to [0, 100]
 */
export function calculateMasteryScore(
  attempts: readonly AttemptResult[],
  currentScore: number,
): number {
  if (attempts.length === 0) return currentScore;

  const { CORRECTNESS_WEIGHT, DIFFICULTY_WEIGHT, RECENCY_WEIGHT } =
    ENGINE_CONFIG;

  let weightedSum = 0;
  let totalWeight = 0;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i]!;
    const correctness = attempt.isCorrect ? 1.0 : 0.0;
    const diffMult = difficultyMultiplier(attempt.difficulty);
    const recency = recencyWeight(i, attempts.length);

    const score =
      correctness * CORRECTNESS_WEIGHT +
      diffMult * DIFFICULTY_WEIGHT +
      recency * RECENCY_WEIGHT;

    weightedSum += score * recency * 100;
    totalWeight += recency;
  }

  const attemptScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

  // Blend factor increases with more attempts (more data = more trust in new score)
  const blendFactor = Math.min(attempts.length / 5, 0.6);
  const newScore =
    attemptScore * blendFactor + currentScore * (1 - blendFactor);

  return Math.round(Math.max(0, Math.min(100, newScore)));
}

/**
 * Applies time-based decay to a mastery score.
 *
 * Concepts untouched for longer than DECAY_DAYS lose points gradually.
 * Score never drops below DECAY_FLOOR — positive-only failure state
 * matching the grades 6–12 emotional design decision.
 *
 * @param currentScore - Current mastery score (0-100)
 * @param lastActivityTimestamp - When the concept was last studied (ms epoch)
 * @param now - Current timestamp (ms epoch), defaults to Date.now()
 * @returns Decayed score, never below DECAY_FLOOR
 */
export function applyDecay(
  currentScore: number,
  lastActivityTimestamp: number | null,
  now: number = Date.now(),
): number {
  if (lastActivityTimestamp === null) return currentScore;

  const daysSinceActivity =
    (now - lastActivityTimestamp) / (1000 * 60 * 60 * 24);

  if (daysSinceActivity <= ENGINE_CONFIG.DECAY_DAYS) return currentScore;

  const decayDays = daysSinceActivity - ENGINE_CONFIG.DECAY_DAYS;
  const decayAmount = decayDays * ENGINE_CONFIG.DECAY_RATE_PER_DAY;

  return Math.max(
    ENGINE_CONFIG.DECAY_FLOOR,
    Math.round(currentScore - decayAmount),
  );
}

/**
 * Determines concept status based on mastery score.
 *
 * @param score - Current mastery score (0-100)
 * @param wasLocked - Whether the concept was previously locked
 * @param hasDecayed - Whether time-based decay has been applied
 * @returns The appropriate concept status
 */
export function getStatusFromScore(
  score: number,
  wasLocked: boolean,
  hasDecayed: boolean = false,
): ConceptStatus {
  if (wasLocked) return 'locked';
  if (hasDecayed) return 'decayed';
  if (score >= ENGINE_CONFIG.MASTERY_THRESHOLD) return 'mastered';
  if (score > 0) return 'in-progress';
  return 'in-progress';
}
