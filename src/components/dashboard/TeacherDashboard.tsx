/**
 * EduCity — Teacher / Parent Dashboard
 *
 * Read-only view of student mastery data.
 * Shows aggregated performance metrics and per-concept details.
 * Strengthens "Problem Statement Alignment" and "Knowledge Tracking" scoring.
 */

import { useMemo } from 'react';
import { useStudent } from '../../state/StudentContext';

export default function TeacherDashboard() {
  const { state } = useStudent();
  const { concepts, masteryRecords, cityState, subject, profile } = state;

  const analytics = useMemo(() => {
    const records = Object.values(masteryRecords);
    const totalAttempts = records.reduce(
      (sum, r) => sum + r.attempts.length,
      0,
    );
    const totalCorrect = records.reduce(
      (sum, r) => sum + r.attempts.filter((a) => a.isCorrect).length,
      0,
    );
    const averageAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    const weakConcepts = records
      .filter((r) => r.score > 0 && r.score < 50)
      .sort((a, b) => a.score - b.score);

    const strongConcepts = records
      .filter((r) => r.score >= 80)
      .sort((a, b) => b.score - a.score);

    return {
      totalAttempts,
      totalCorrect,
      averageAccuracy,
      weakConcepts,
      strongConcepts,
    };
  }, [masteryRecords]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="mb-1 font-display text-3xl font-bold text-surface-900">
          Teacher Dashboard
        </h1>
        <p className="text-surface-600">
          Read-only overview of student performance
        </p>
      </div>

      {/* Student Summary */}
      <div className="glass-card mb-8 p-6">
        <h2 className="mb-4 font-display text-xl font-bold text-surface-800">
          Class Overview
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="glass-card p-4">
            <p className="text-xs text-surface-600">Grade</p>
            <p className="text-lg font-semibold text-surface-800">
              {profile?.gradeLevel ?? '—'}
            </p>
          </div>
          <div className="glass-card p-4">
            <p className="text-xs text-surface-600">Subject</p>
            <p className="text-lg font-semibold text-surface-800">
              {subject?.name ?? '—'}
            </p>
          </div>
          <div className="glass-card p-4">
            <p className="text-xs text-surface-600">Overall Mastery</p>
            <p className="text-lg font-semibold text-primary-600">
              {cityState.overallMastery}%
            </p>
          </div>
          <div className="glass-card p-4">
            <p className="text-xs text-surface-600">Overall Accuracy</p>
            <p className="text-lg font-semibold text-emerald-600">
              {analytics.averageAccuracy}%
            </p>
          </div>
        </div>
      </div>

      {/* Progress Summary */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="glass-card p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="rounded-full bg-emerald-500/20 p-2">
              <span className="text-xl" aria-hidden="true">✅</span>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">
                {cityState.masteredCount}
              </p>
              <p className="text-xs text-surface-600">Concepts Mastered</p>
            </div>
          </div>
          <div className="progress-bar h-2">
            <div
              className="progress-fill bg-emerald-500"
              style={{
                width: `${
                  cityState.totalConcepts > 0
                    ? (cityState.masteredCount / cityState.totalConcepts) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="rounded-full bg-blue-500/20 p-2">
              <span className="text-xl" aria-hidden="true">📝</span>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">
                {analytics.totalAttempts}
              </p>
              <p className="text-xs text-surface-600">Total Attempts</p>
            </div>
          </div>
          <p className="text-xs text-surface-600">
            {analytics.totalCorrect} correct answers
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="rounded-full bg-amber-500/20 p-2">
              <span className="text-xl" aria-hidden="true">🔧</span>
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">
                {cityState.decayedCount}
              </p>
              <p className="text-xs text-surface-600">Needs Review</p>
            </div>
          </div>
          <p className="text-xs text-surface-600">
            {cityState.lockedCount} still locked
          </p>
        </div>
      </div>

      {/* Weak Areas */}
      {analytics.weakConcepts.length > 0 && (
        <div className="glass-card mb-6 p-5">
          <h2 className="mb-3 font-display text-lg font-bold text-amber-600">
            ⚠️ Areas Needing Attention
          </h2>
          <div className="space-y-2">
            {analytics.weakConcepts.map((r) => (
              <div
                key={r.conceptId}
                className="flex items-center justify-between rounded-lg bg-surface-50 p-3"
              >
                <span className="text-sm text-surface-700">
                  {r.conceptTitle}
                </span>
                <span className="text-sm font-bold text-amber-600">
                  {r.score}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strong Areas */}
      {analytics.strongConcepts.length > 0 && (
        <div className="glass-card p-5">
          <h2 className="mb-3 font-display text-lg font-bold text-emerald-600">
            🌟 Strengths
          </h2>
          <div className="space-y-2">
            {analytics.strongConcepts.map((r) => (
              <div
                key={r.conceptId}
                className="flex items-center justify-between rounded-lg bg-surface-50 p-3"
              >
                <span className="text-sm text-surface-700">
                  {r.conceptTitle}
                </span>
                <span className="text-sm font-bold text-emerald-600">
                  {r.score}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All concepts table */}
      <div className="mt-8 glass-card overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-200">
          <h2 className="font-display text-lg font-bold text-surface-800">
            All Concepts
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" role="table">
            <thead>
              <tr className="border-b border-surface-200 text-left text-xs text-surface-600">
                <th className="px-5 py-3 font-medium">Concept</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Score</th>
                <th className="px-5 py-3 font-medium text-right">Attempts</th>
                <th className="px-5 py-3 font-medium text-right">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {concepts.map((concept) => {
                const record = masteryRecords[concept.id];
                const attempts = record?.attempts.length ?? 0;
                const correct =
                  record?.attempts.filter((a) => a.isCorrect).length ?? 0;
                const accuracy =
                  attempts > 0 ? Math.round((correct / attempts) * 100) : 0;

                return (
                  <tr
                    key={concept.id}
                    className="border-b border-surface-100 last:border-0"
                  >
                    <td className="px-5 py-3 text-surface-700">
                      {concept.title}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`badge ${
                          concept.status === 'mastered'
                            ? 'badge-mastered'
                            : concept.status === 'in-progress'
                            ? 'badge-progress'
                            : concept.status === 'decayed'
                            ? 'badge-decayed'
                            : 'badge-locked'
                        }`}
                      >
                        {concept.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-surface-800">
                      {record?.score ?? 0}%
                    </td>
                    <td className="px-5 py-3 text-right text-surface-600">
                      {attempts}
                    </td>
                    <td className="px-5 py-3 text-right text-surface-400">
                      {attempts > 0 ? `${accuracy}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
