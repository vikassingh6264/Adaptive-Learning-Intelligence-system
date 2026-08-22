/**
 * EduCity — Learning Flow
 *
 * Orchestrates the full learning loop:
 * 1. Explanation → 2. Assessment → 3. Feedback → 4. City Update
 *
 * This IS the core demo — the vertical slice that must work reliably.
 */

import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useStudent } from '../../state/StudentContext';
import ExplanationPanel from './ExplanationPanel';
import AssessmentPanel from './AssessmentPanel';
import FeedbackPanel from './FeedbackPanel';
import type { AssessmentQuestionResponse, FeedbackResponse } from '../../api/llmApi';
import type { AttemptResult } from '../../engine/types';

type LearningStep = 'explanation' | 'assessment' | 'feedback' | 'complete';

interface AnswerResult {
  question: AssessmentQuestionResponse;
  studentAnswer: string;
  isCorrect: boolean;
  feedback: FeedbackResponse | null;
}

export default function LearningFlow() {
  const { conceptId } = useParams<{ conceptId: string }>();
  const [searchParams] = useSearchParams();
  const isRepairMode = searchParams.get('mode') === 'repair';
  const navigate = useNavigate();
  const { state, dispatch, currentExplanationStyle, getMasteryRecord } = useStudent();

  const [step, setStep] = useState<LearningStep>('explanation');
  const [answerResults, setAnswerResults] = useState<AnswerResult[]>([]);
  const [currentFeedbackIndex, setCurrentFeedbackIndex] = useState(0);

  const concept = state.concepts.find((c) => c.id === conceptId);
  const masteryRecord = conceptId ? getMasteryRecord(conceptId) : null;

  // Set current concept on mount
  useEffect(() => {
    if (conceptId) {
      dispatch({ type: 'SET_CURRENT_CONCEPT', payload: conceptId });
    }
    return () => {
      dispatch({ type: 'SET_CURRENT_CONCEPT', payload: null });
    };
  }, [conceptId, dispatch]);

  // Start repair if in repair mode
  useEffect(() => {
    if (isRepairMode && conceptId) {
      dispatch({ type: 'START_REPAIR', payload: conceptId });
    }
  }, [isRepairMode, conceptId, dispatch]);

  const handleExplanationDone = useCallback(() => {
    setStep('assessment');
  }, []);

  const handleAssessmentComplete = useCallback(
    (results: AnswerResult[]) => {
      setAnswerResults(results);

      // Record each attempt
      for (const result of results) {
        if (!conceptId) continue;
        const attempt: AttemptResult = {
          questionId: result.question.id,
          conceptId,
          isCorrect: result.isCorrect,
          difficulty: result.question.difficulty,
          studentAnswer: result.studentAnswer,
          timestamp: Date.now(),
        };
        dispatch({ type: 'RECORD_ATTEMPT', payload: attempt });
      }

      setStep('feedback');
      setCurrentFeedbackIndex(0);
    },
    [conceptId, dispatch],
  );

  const handleFeedbackNext = useCallback(() => {
    if (currentFeedbackIndex < answerResults.length - 1) {
      setCurrentFeedbackIndex((i) => i + 1);
    } else {
      setStep('complete');
    }
  }, [currentFeedbackIndex, answerResults.length]);

  if (!concept || !conceptId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="glass-card p-8 text-center">
          <p className="text-lg text-surface-600">Concept not found</p>
          <button onClick={() => navigate('/city')} className="btn-primary mt-4">
            Back to City
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {/* Step indicator */}
      <nav aria-label="Learning progress" className="mb-8">
        <ol className="flex items-center gap-2" role="list">
          {(['explanation', 'assessment', 'feedback', 'complete'] as const).map(
            (s, i) => (
              <li key={s} className="flex items-center gap-2">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                    step === s
                      ? 'bg-primary-500 text-white'
                      : i < ['explanation', 'assessment', 'feedback', 'complete'].indexOf(step)
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-surface-700 text-surface-500'
                  }`}
                  aria-current={step === s ? 'step' : undefined}
                >
                  {i + 1}
                </div>
                <span
                  className={`hidden text-sm sm:inline ${
                    step === s ? 'text-primary-600 font-medium' : 'text-surface-500'
                  }`}
                >
                  {s === 'explanation'
                    ? 'Learn'
                    : s === 'assessment'
                    ? 'Practice'
                    : s === 'feedback'
                    ? 'Review'
                    : 'Done'}
                </span>
                {i < 3 && (
                  <div className="hidden h-px w-8 bg-surface-200 sm:block" aria-hidden="true" />
                )}
              </li>
            ),
          )}
        </ol>
      </nav>

      {/* Concept title and Back button */}
      <header className="mb-6">
        <button
          onClick={() => navigate('/city')}
          className="mb-4 flex items-center gap-2 text-sm font-medium text-surface-400 transition-colors hover:text-surface-200"
          aria-label="Back to City"
        >
          <span aria-hidden="true">←</span> Back to City
        </button>
        <h1 className="font-display text-2xl font-bold text-surface-900 sm:text-3xl">
          {isRepairMode ? '🔧 Repair Quest: ' : ''}
          {concept.title}
        </h1>
        {masteryRecord && (
          <p className="mt-1 text-sm text-surface-500">
            Current mastery: {masteryRecord.score}% • Attempts:{' '}
            {masteryRecord.attempts.length}
          </p>
        )}
      </header>

      {/* Step content */}
      {step === 'explanation' && (
        <ExplanationPanel
          conceptId={conceptId}
          conceptTitle={concept.title}
          gradeLevel={state.profile?.gradeLevel ?? 8}
          explanationStyle={currentExplanationStyle}
          isRepairMode={isRepairMode}
          recentPerformance={
            masteryRecord?.attempts.slice(-3).map((a) => ({
              isCorrect: a.isCorrect,
              difficulty: a.difficulty,
            })) ?? []
          }
          onDone={handleExplanationDone}
        />
      )}

      {step === 'assessment' && (
        <AssessmentPanel
          conceptId={conceptId}
          conceptTitle={concept.title}
          gradeLevel={state.profile?.gradeLevel ?? 8}
          difficulty={state.currentDifficulty}
          masteryScore={concept.masteryScore}
          recentPerformance={
            masteryRecord?.attempts.slice(-3).map((a) => ({
              isCorrect: a.isCorrect,
              difficulty: a.difficulty,
              studentAnswer: a.studentAnswer,
            })) ?? []
          }
          onComplete={handleAssessmentComplete}
        />
      )}

      {step === 'feedback' && answerResults[currentFeedbackIndex] && (
        <FeedbackPanel
          result={answerResults[currentFeedbackIndex]!}
          conceptTitle={concept.title}
          gradeLevel={state.profile?.gradeLevel ?? 8}
          currentIndex={currentFeedbackIndex}
          totalCount={answerResults.length}
          onNext={handleFeedbackNext}
        />
      )}

      {step === 'complete' && (
        <div className="glass-card p-8 text-center animate-fade-in">
          <div className="mb-4 text-6xl" aria-hidden="true">
            {concept.masteryScore >= 80 ? '🎉' : '💪'}
          </div>
          <h2 className="mb-2 font-display text-2xl font-bold text-surface-900">
            {concept.masteryScore >= 80
              ? 'Concept Mastered!'
              : 'Great Progress!'}
          </h2>
          <p className="mb-6 text-surface-600">
            Your mastery score for{' '}
            <span className="font-semibold text-surface-900">
              {concept.title}
            </span>{' '}
            is now{' '}
            <span className="text-lg font-bold text-primary-600">
              {concept.masteryScore}%
            </span>
          </p>

          {/* Score summary */}
          <div className="mx-auto mb-6 max-w-xs">
            <div className="progress-bar h-3">
              <div
                className={`progress-fill ${
                  concept.masteryScore >= 80
                    ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                    : 'bg-gradient-to-r from-blue-400 to-primary-400'
                }`}
                style={{ width: `${concept.masteryScore}%` }}
                role="progressbar"
                aria-valuenow={concept.masteryScore}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              onClick={() => navigate('/city')}
              className="btn-primary"
            >
              <span aria-hidden="true">🏙️</span>
              Back to City
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-ghost"
            >
              <span aria-hidden="true">📊</span>
              View Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
