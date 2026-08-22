/**
 * EduCity — Setup Screen
 *
 * Landing page where students enter grade level and subject name.
 * Triggers live curriculum generation from the LLM — no hardcoded content.
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudent } from '../../state/StudentContext';
import { generateCurriculum } from '../../api/llmApi';
import CityLoader from '../common/CityLoader';
import type { Concept, Subject, BuildingType } from '../../engine/types';

const GRADE_OPTIONS = Array.from({ length: 7 }, (_, i) => i + 6); // 6–12

export default function SetupScreen() {
  const [grade, setGrade] = useState(8);
  const [subject, setSubject] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { dispatch } = useStudent();
  const navigate = useNavigate();

  const handleStart = useCallback(async () => {
    if (!subject.trim()) {
      setError('Please enter a subject name.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await generateCurriculum(subject.trim(), grade);

      // Transform LLM response into our data model
      const subjectId = `subject-${Date.now()}`;
      const concepts: Concept[] = [];
      const topics = result.topics.map((topic) => {
        const topicConcepts: Concept[] = topic.concepts.map((c, idx) => ({
          id: c.id,
          title: c.title,
          topicId: topic.id,
          prerequisites: c.prerequisites,
          gradeLevel: grade,
          masteryScore: 0,
          buildingType: (c.buildingType || 'school') as BuildingType,
          // First concept with no prerequisites starts unlocked
          status:
            c.prerequisites.length === 0 && concepts.length === 0 && idx === 0
              ? ('in-progress' as const)
              : c.prerequisites.length === 0
              ? ('in-progress' as const)
              : ('locked' as const),
          lastAttemptAt: null,
          lastMasteredAt: null,
          attemptCount: 0,
        }));
        concepts.push(...topicConcepts);
        return {
          id: topic.id,
          title: topic.title,
          subjectId,
          concepts: topicConcepts,
        };
      });

      const subjectData: Subject = {
        id: subjectId,
        name: subject.trim(),
        gradeLevel: grade,
        topics,
        theme: result.theme,
      };

      dispatch({
        type: 'SET_PROFILE',
        payload: {
          id: `student-${Date.now()}`,
          gradeLevel: grade,
          subject: subject.trim(),
          createdAt: Date.now(),
        },
      });

      dispatch({
        type: 'SET_CURRICULUM',
        payload: { subject: subjectData, concepts },
      });

      navigate('/city');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate curriculum';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [subject, grade, dispatch, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Hero */}
        <div className="mb-10 text-center">
          <h1 className="mb-2 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
            <span className="gradient-text">EduCity</span>
          </h1>
          <p className="text-lg text-surface-600">
            Fetching the latest curriculum data...
          </p>
        </div>

        {/* Setup Form */}
        <div className="glass-card p-8 min-h-[400px] flex flex-col justify-center">
          {isLoading ? (
            <CityLoader message="Architecting your curriculum..." />
          ) : (
            <>
              <h2 className="mb-6 text-center font-display text-2xl font-bold text-surface-800">
                Start Your Learning Journey
              </h2>

              <div className="space-y-5">
                {/* Grade Selection */}
                <div>
                  <label
                    htmlFor="grade-select"
                    className="mb-1.5 block text-sm font-medium text-surface-700"
                  >
                    Your Grade
                  </label>
                  <select
                    id="grade-select"
                    value={grade}
                    onChange={(e) => setGrade(Number(e.target.value))}
                    className="select"
                    disabled={isLoading}
                    aria-describedby="grade-help"
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                  <p id="grade-help" className="mt-1 text-xs text-surface-600">
                    Adapts complexity of explanations and questions.
                  </p>
                </div>

                {/* Subject Input */}
                <div>
                  <label
                    htmlFor="subject-input"
                    className="mb-1.5 block text-sm font-medium text-surface-700"
                  >
                    Subject to Learn
                  </label>
                  <input
                    id="subject-input"
                    type="text"
                    list="subject-suggestions"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleStart()}
                    placeholder="e.g. Physics, World History, Biology..."
                    className="input"
                    disabled={isLoading}
                    maxLength={100}
                    aria-describedby="subject-help"
                    autoFocus
                  />
                  <datalist id="subject-suggestions">
                    <option value="Physics" />
                    <option value="World History" />
                    <option value="Biology" />
                    <option value="Computer Science" />
                    <option value="Algebra" />
                    <option value="Economics" />
                    <option value="Chemistry" />
                  </datalist>
                  <p id="subject-help" className="mt-1 text-xs text-surface-600">
                    E.g., "Biology", "World War II", "Python Programming"
                  </p>
                </div>

                {/* Error */}
                {error && (
                  <div
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
                    role="alert"
                  >
                    <p className="font-medium">Something went wrong</p>
                    <p className="mt-1 text-red-400">{error}</p>
                    <button
                      onClick={handleStart}
                      className="mt-2 text-xs font-semibold text-red-300 underline hover:text-red-200"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {/* Submit */}
                <button
                  onClick={handleStart}
                  disabled={isLoading || !subject.trim()}
                  className="btn-primary w-full text-base"
                >
                  <span aria-hidden="true">🏗️</span>
                  Build My City
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-surface-600">
          Powered by AI — your curriculum is generated in real-time
        </p>
      </div>
    </div>
  );
}
