import { describe, it, expect } from 'vitest';
import { getNextDifficulty, getExplanationStyle } from '../difficultyAdapter';
import type { AttemptResult } from '../types';

describe('Difficulty Adapter', () => {
  const createAttempt = (isCorrect: boolean, difficulty: 'easy' | 'medium' | 'hard' = 'medium'): AttemptResult => ({
    questionId: 'q1',
    conceptId: 'c1',
    isCorrect,
    difficulty,
    studentAnswer: 'ans',
    timestamp: Date.now(),
  });

  describe('getNextDifficulty', () => {
    it('stays the same if fewer than 2 attempts', () => {
      expect(getNextDifficulty([], 'medium')).toBe('medium');
      expect(getNextDifficulty([createAttempt(true)], 'medium')).toBe('medium');
    });

    it('increases difficulty after 2 consecutive correct answers', () => {
      expect(getNextDifficulty([createAttempt(true, 'easy'), createAttempt(true, 'easy')], 'easy')).toBe('medium');
      expect(getNextDifficulty([createAttempt(true, 'medium'), createAttempt(true, 'medium')], 'medium')).toBe('hard');
      // Maxes out at hard
      expect(getNextDifficulty([createAttempt(true, 'hard'), createAttempt(true, 'hard')], 'hard')).toBe('hard');
    });

    it('decreases difficulty after 2 consecutive incorrect answers', () => {
      expect(getNextDifficulty([createAttempt(false, 'hard'), createAttempt(false, 'hard')], 'hard')).toBe('medium');
      expect(getNextDifficulty([createAttempt(false, 'medium'), createAttempt(false, 'medium')], 'medium')).toBe('easy');
      // Bottoms out at easy
      expect(getNextDifficulty([createAttempt(false, 'easy'), createAttempt(false, 'easy')], 'easy')).toBe('easy');
    });

    it('stays the same if mixed results', () => {
      expect(getNextDifficulty([createAttempt(true, 'medium'), createAttempt(false, 'medium')], 'medium')).toBe('medium');
    });
  });

  describe('getExplanationStyle', () => {
    it('defaults to standard', () => {
      expect(getExplanationStyle([])).toBe('standard');
    });

    it('switches to simple if 2 consecutive incorrect answers', () => {
      expect(getExplanationStyle([createAttempt(false), createAttempt(false)])).toBe('simplified');
    });

    it('switches to advanced if 2 consecutive correct answers at hard difficulty', () => {
      expect(getExplanationStyle([createAttempt(true, 'hard'), createAttempt(true, 'hard')])).toBe('advanced');
    });
  });
});
