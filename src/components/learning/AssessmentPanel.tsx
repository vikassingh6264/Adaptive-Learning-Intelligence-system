/**
 * EduCity — Assessment Panel
 *
 * Renders mixed-format assessment questions generated live by the LLM.
 * Supports MCQ, fill-in-blank, and short-scenario question types.
 * Questions are NEVER cached — always freshly generated.
 */

import { useState, useEffect, useCallback } from 'react';
import { generateAssessment, generateFeedback } from '../../api/llmApi';
import type { AssessmentQuestionResponse, FeedbackResponse } from '../../api/llmApi';
import type { DifficultyLevel } from '../../engine/types';

interface AssessmentPanelProps {
  conceptId: string;
  conceptTitle: string;
  gradeLevel: number;
  difficulty: DifficultyLevel;
  masteryScore: number;
  recentPerformance: Array<{
    isCorrect: boolean;
    difficulty: DifficultyLevel;
    studentAnswer?: string;
  }>;
  onComplete: (
    results: Array<{
      question: AssessmentQuestionResponse;
      studentAnswer: string;
      isCorrect: boolean;
      feedback: FeedbackResponse | null;
    }>,
  ) => void;
}

export default function AssessmentPanel({
  conceptId,
  conceptTitle,
  gradeLevel,
  difficulty,
  masteryScore,
  recentPerformance,
  onComplete,
}: AssessmentPanelProps) {
  const [questions, setQuestions] = useState<AssessmentQuestionResponse[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load questions on mount — always fresh, never cached
  useEffect(() => {
    setIsLoading(true);
    setError(null);

    generateAssessment({
      conceptTitle,
      conceptId,
      gradeLevel,
      difficulty,
      masteryScore,
      questionCount: 4,
      recentPerformance,
    })
      .then((result) => {
        setQuestions(result.questions);
        setIsLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setIsLoading(false);
      });
  }, [conceptId, conceptTitle, gradeLevel, difficulty, masteryScore, recentPerformance]);

  const currentQuestion = questions[currentIndex];
  const currentAnswer = currentQuestion ? (answers[currentQuestion.id] ?? '') : '';

  const handleAnswerChange = useCallback(
    (value: string) => {
      if (!currentQuestion) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: value }));
    },
    [currentQuestion],
  );

  const handleNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentIndex, questions.length]);

  const handleSubmit = useCallback(async () => {
    setIsSubmitting(true);

    try {
      const results = await Promise.all(
        questions.map(async (q) => {
          const studentAnswer = answers[q.id] ?? '';
          const isCorrect = checkAnswer(q, studentAnswer);

          // Generate feedback for each answer — never cached
          let feedback: FeedbackResponse | null = null;
          try {
            feedback = await generateFeedback({
              conceptTitle,
              gradeLevel,
              question: q.question,
              correctAnswer: q.correctAnswer,
              studentAnswer,
              isCorrect,
              questionType: q.type,
            });
          } catch {
            // Feedback generation failed — still continue with results
          }

          return { question: q, studentAnswer, isCorrect, feedback };
        }),
      );

      onComplete(results);
    } catch {
      setError('Failed to submit answers. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [questions, answers, onComplete, conceptTitle, gradeLevel]);

  const handleRetry = useCallback(() => {
    setError(null);
    setIsLoading(true);
    generateAssessment({
      conceptTitle,
      conceptId,
      gradeLevel,
      difficulty,
      masteryScore,
      questionCount: 4,
      recentPerformance,
    })
      .then((result) => {
        setQuestions(result.questions);
        setAnswers({});
        setCurrentIndex(0);
        setIsLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setIsLoading(false);
      });
  }, [conceptId, conceptTitle, gradeLevel, difficulty, masteryScore, recentPerformance]);

  if (error) {
    return (
      <div className="glass-card p-6" role="alert">
        <h2 className="mb-2 text-lg font-semibold text-red-300">
          Failed to load questions
        </h2>
        <p className="mb-4 text-sm text-red-400">{error}</p>
        <button onClick={handleRetry} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-6">
          <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary-400/30 border-t-primary-400" aria-hidden="true" />
          <p className="text-surface-600">Generating questions...</p>
        </div>
        <div className="space-y-4" aria-label="Loading questions">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const isLastQuestion = currentIndex === questions.length - 1;
  const allAnswered = questions.every((q) => (answers[q.id] ?? '').trim().length > 0);

  return (
    <div className="glass-card overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="border-b border-surface-700/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">✍️</span>
            <h2 className="font-display text-lg font-bold text-surface-900">
              Practice
            </h2>
          </div>
          <span className="text-sm text-surface-600">
            Question {currentIndex + 1} of {questions.length}
          </span>
        </div>
        {/* Question progress */}
        <div className="mt-3 flex gap-1">
          {questions.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < currentIndex
                  ? 'bg-primary-400'
                  : i === currentIndex
                  ? 'bg-primary-400/60'
                  : 'bg-surface-700'
              }`}
              aria-hidden="true"
            />
          ))}
        </div>
      </div>

      {/* Question */}
      <div className="px-6 py-5">
        {/* Difficulty badge */}
        <span
          className={`badge mb-3 ${
            currentQuestion.difficulty === 'easy'
              ? 'bg-emerald-500/20 text-emerald-300'
              : currentQuestion.difficulty === 'hard'
              ? 'bg-red-500/20 text-red-300'
              : 'bg-blue-500/20 text-blue-300'
          }`}
        >
          {currentQuestion.difficulty}
        </span>

        <p className="mb-5 text-lg leading-relaxed text-surface-800">
          {currentQuestion.question}
        </p>

        {/* MCQ Options */}
        {currentQuestion.type === 'mcq' && currentQuestion.options && (
          <fieldset className="space-y-2">
            <legend className="sr-only">Select your answer</legend>
            {currentQuestion.options.map((option, i) => (
              <label
                key={i}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all ${
                  currentAnswer === option
                    ? 'border-primary-400 bg-primary-500/10'
                    : 'border-surface-600 hover:border-surface-500 hover:bg-surface-800/50'
                }`}
              >
                <input
                  type="radio"
                  name={`question-${currentQuestion.id}`}
                  value={option}
                  checked={currentAnswer === option}
                  onChange={() => handleAnswerChange(option)}
                  className="h-4 w-4 accent-primary-400"
                />
                <span className="text-sm text-surface-700">{option}</span>
              </label>
            ))}
          </fieldset>
        )}

        {/* Fill-in-blank / Short-scenario */}
        {(currentQuestion.type === 'fill-in-blank' ||
          currentQuestion.type === 'short-scenario') && (
          <div>
            <label htmlFor={`answer-${currentQuestion.id}`} className="sr-only">
              Your answer
            </label>
            {currentQuestion.type === 'fill-in-blank' ? (
              <input
                id={`answer-${currentQuestion.id}`}
                type="text"
                value={currentAnswer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="Type your answer..."
                className="input"
                autoFocus
              />
            ) : (
              <textarea
                id={`answer-${currentQuestion.id}`}
                value={currentAnswer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="Describe your answer..."
                className="input min-h-[100px] resize-y"
                rows={3}
              />
            )}
          </div>
        )}

        {/* Hint */}
        {currentQuestion.hint && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-primary-400 hover:text-primary-300">
              💡 Need a hint?
            </summary>
            <p className="mt-2 text-sm text-surface-600">
              {currentQuestion.hint}
            </p>
          </details>
        )}
      </div>

      {/* Actions */}
      <div className="border-t border-surface-700/50 px-6 py-4 flex justify-between">
        {currentIndex > 0 && (
          <button
            onClick={() => setCurrentIndex((i) => i - 1)}
            className="btn-ghost"
          >
            ← Previous
          </button>
        )}
        <div className="ml-auto flex gap-2">
          {!isLastQuestion ? (
            <button
              onClick={handleNext}
              disabled={!currentAnswer.trim()}
              className="btn-primary"
            >
              Next →
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!allAnswered || isSubmitting}
              className="btn-accent"
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                  Checking...
                </>
              ) : (
                'Submit All ✓'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Checks if a student's answer is correct.
 * For MCQ: exact match against correctAnswer
 * For fill-in-blank: case-insensitive trimmed match
 * For short-scenario: basic keyword containment (LLM provides the real evaluation)
 */
function checkAnswer(
  question: AssessmentQuestionResponse,
  studentAnswer: string,
): boolean {
  const answer = studentAnswer.trim().toLowerCase();
  const correct = question.correctAnswer.trim().toLowerCase();

  if (question.type === 'mcq') {
    return answer === correct;
  }

  if (question.type === 'fill-in-blank') {
    return answer === correct || correct.includes(answer) || answer.includes(correct);
  }

  // Short scenario — check for key words from the correct answer
  const keywords = correct
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const matchCount = keywords.filter((kw) => answer.includes(kw)).length;
  return matchCount >= Math.ceil(keywords.length * 0.4);
}
