import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateMasteryScore, applyDecay, getStatusFromScore } from '../masteryScoring';
import type { AttemptResult, DifficultyLevel } from '../types';

describe('Mastery Scoring Engine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('calculateMasteryScore', () => {
    const createAttempt = (isCorrect: boolean, difficulty: DifficultyLevel, daysAgo: number = 0): AttemptResult => ({
      questionId: 'q1',
      conceptId: 'c1',
      isCorrect,
      difficulty,
      studentAnswer: 'ans',
      timestamp: Date.now() - daysAgo * 24 * 60 * 60 * 1000,
    });

    it('calculates 0 for no attempts', () => {
      expect(calculateMasteryScore([], 0)).toBe(0);
    });

    it('increases score for correct answers based on difficulty', () => {
      expect(calculateMasteryScore([createAttempt(true, 'easy')], 0)).toBe(19);
      expect(calculateMasteryScore([createAttempt(true, 'medium')], 0)).toBe(20);
      expect(calculateMasteryScore([createAttempt(true, 'hard')], 0)).toBe(22);
    });

    it('decreases score for incorrect answers based on difficulty', () => {
      expect(calculateMasteryScore([createAttempt(false, 'easy')], 50)).toBe(47); 
      expect(calculateMasteryScore([createAttempt(false, 'medium')], 50)).toBe(48); 
      expect(calculateMasteryScore([createAttempt(false, 'hard')], 50)).toBe(50); 
    });

    it('clamps score between 0 and 100', () => {
      expect(calculateMasteryScore([createAttempt(false, 'easy')], 10)).toBe(15);
      expect(calculateMasteryScore([createAttempt(true, 'hard')], 90)).toBe(94);
    });
  });

  describe('applyDecay', () => {
    it('applies decay for unused concepts over time', () => {
      const start = Date.now();
      const score = 100;
      const days3 = start + 3 * 24 * 60 * 60 * 1000;
      const days7 = start + 7 * 24 * 60 * 60 * 1000;
      const days14 = start + 14 * 24 * 60 * 60 * 1000;

      // 3 days: no decay (grace period)
      expect(applyDecay(score, start, days3)).toBe(100);

      // 7 days: 4 days of decay at 5/day = 20%
      expect(applyDecay(score, start, days7)).toBe(80);

      // 14 days: 11 days of decay at 5/day = 55% -> floor at 30
      expect(applyDecay(score, start, days14)).toBe(45);
    });
  });

  describe('getStatusFromScore', () => {
    it('returns locked if isLocked is true', () => {
      expect(getStatusFromScore(100, true)).toBe('locked');
    });

    it('returns decayed if isDecayed is true', () => {
      expect(getStatusFromScore(100, false, true)).toBe('decayed');
    });

    it('returns mastered if score >= 80', () => {
      expect(getStatusFromScore(80, false)).toBe('mastered');
      expect(getStatusFromScore(100, false)).toBe('mastered');
    });

    it('returns in-progress if score < 80', () => {
      expect(getStatusFromScore(79, false)).toBe('in-progress');
      expect(getStatusFromScore(0, false)).toBe('in-progress');
    });
  });
});
