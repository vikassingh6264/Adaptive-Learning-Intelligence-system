/**
 * EduCity — Feedback Panel
 *
 * Displays per-answer feedback from the LLM.
 * Shows correct/incorrect state, specific feedback explaining why,
 * encouragement, and suggestions for improvement.
 *
 * Feedback is NEVER cached — always specific to the student's actual answer.
 */

import type { AssessmentQuestionResponse, FeedbackResponse } from '../../api/llmApi';
import Typewriter from '../common/Typewriter';

interface AnswerResult {
  question: AssessmentQuestionResponse;
  studentAnswer: string;
  isCorrect: boolean;
  feedback: FeedbackResponse | null;
}

interface FeedbackPanelProps {
  result: AnswerResult;
  conceptTitle: string;
  gradeLevel: number;
  currentIndex: number;
  totalCount: number;
  onNext: () => void;
}

export default function FeedbackPanel({
  result,
  currentIndex,
  totalCount,
  onNext,
}: FeedbackPanelProps) {
  const { question, studentAnswer, isCorrect, feedback } = result;

  return (
    <div className="glass-card overflow-hidden animate-slide-up">
      {/* Header */}
      <div
        className={`px-6 py-4 ${
          isCorrect
            ? 'bg-emerald-500/10 border-b border-emerald-500/20'
            : 'bg-red-500/10 border-b border-red-500/20'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden="true">
              {isCorrect ? '✅' : '💡'}
            </span>
            <h2 className="font-display text-lg font-bold">
              {isCorrect ? (
                <span className="text-emerald-300">Correct!</span>
              ) : (
                <span className="text-amber-300">Not quite</span>
              )}
            </h2>
          </div>
          <span className="text-sm text-surface-600">
            {currentIndex + 1} / {totalCount}
          </span>
        </div>
      </div>

      <div className="space-y-5 px-6 py-5">
        {/* Question recap */}
        <div>
          <p className="text-sm text-surface-700 font-semibold mb-1">Question:</p>
          <p className="text-surface-900 font-medium">{question.question}</p>
        </div>

        {/* Answer comparison */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div
            className={`rounded-lg p-3 ${
              isCorrect
                ? 'bg-emerald-500/10 border border-emerald-500/20'
                : 'bg-red-500/10 border border-red-500/20'
            }`}
          >
            <p className="text-xs font-semibold text-surface-700 mb-1">
              Your Answer
            </p>
            <p
              className={`font-medium ${
                isCorrect ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold'
              }`}
            >
              {studentAnswer || '(no answer)'}
            </p>
          </div>
          {!isCorrect && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3">
              <p className="text-xs font-semibold text-surface-700 mb-1">
                Correct Answer
              </p>
              <p className="font-bold text-emerald-600">
                {question.correctAnswer}
              </p>
            </div>
          )}
        </div>

        {/* AI Feedback with Typewriter letter-by-letter loading */}
        {feedback && (
          <div className="space-y-3">
            {/* Main feedback */}
            <div className="rounded-lg bg-white/80 border border-surface-200/60 p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-primary-600 mb-1.5">
                🤖 AI Feedback
              </p>
              <p className="text-sm leading-relaxed text-surface-900">
                <Typewriter text={feedback.feedback} speed={20} />
              </p>
            </div>

            {/* Explanation */}
            <div className="rounded-lg bg-primary-500/10 border border-primary-500/20 p-4">
              <h3 className="mb-1 text-sm font-bold text-primary-700">
                📚 Why?
              </h3>
              <p className="text-sm text-surface-900 leading-relaxed">
                <Typewriter text={feedback.explanation} speed={18} />
              </p>
            </div>

            {/* Encouragement */}
            {feedback.encouragement && (
              <div className="rounded-lg bg-accent-500/10 border border-accent-500/20 p-4">
                <p className="text-sm font-medium text-accent-700">
                  <Typewriter text={feedback.encouragement} speed={22} />
                </p>
              </div>
            )}

            {/* Suggestion */}
            {feedback.suggestion && (
              <div className="rounded-lg bg-surface-100 border border-surface-200 p-3">
                <p className="text-xs text-surface-700">
                  💡 <span className="font-semibold">Tip:</span>{' '}
                  <Typewriter text={feedback.suggestion} speed={18} />
                </p>
              </div>
            )}
          </div>
        )}

        {/* Fallback if feedback generation failed */}
        {!feedback && (
          <div className="rounded-lg bg-surface-800/50 p-4">
            <p className="text-sm text-surface-600">
              {isCorrect
                ? 'Great job getting this one right!'
                : `The correct answer was: ${question.correctAnswer}`}
            </p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="border-t border-surface-700/50 px-6 py-4">
        <button onClick={onNext} className="btn-primary w-full">
          {currentIndex < totalCount - 1 ? 'Next Question →' : 'See Results 🎯'}
        </button>
      </div>
    </div>
  );
}
