/**
 * EduCity — Setup Screen
 *
 * Landing page where students enter grade level and subject name.
 * Triggers live curriculum generation from the LLM — no hardcoded content.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudent } from '../../state/StudentContext';
import { generateCurriculum } from '../../api/llmApi';
import CityLoader from '../common/CityLoader';
import type { Concept, Subject, BuildingType } from '../../engine/types';

const GRADE_OPTIONS = Array.from({ length: 7 }, (_, i) => i + 6); // 6–12

const POPULAR_SUBJECTS = [
  { name: 'Physics', icon: '⚛️', category: 'Science' },
  { name: 'World History', icon: '🌍', category: 'Social Studies' },
  { name: 'Biology', icon: '🧬', category: 'Science' },
  { name: 'Computer Science', icon: '💻', category: 'Technology' },
  { name: 'Algebra', icon: '📐', category: 'Mathematics' },
  { name: 'Space Exploration', icon: '🚀', category: 'Science' },
  { name: 'Economics', icon: '📈', category: 'Social Studies' },
  { name: 'Chemistry', icon: '🧪', category: 'Science' },
  { name: 'Ancient Civilizations', icon: '🏛️', category: 'History' },
];

export default function SetupScreen() {
  const [grade, setGrade] = useState(8);
  const [subject, setSubject] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { dispatch } = useStudent();
  const navigate = useNavigate();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredSubjects = POPULAR_SUBJECTS.filter((s) =>
    s.name.toLowerCase().includes(subject.toLowerCase().trim()),
  );

  const handleSelectSubject = (subjectName: string) => {
    setSubject(subjectName);
    setIsOpen(false);
  };

  const handleStart = useCallback(async () => {
    if (!subject.trim()) {
      setError('Please enter or select a subject name.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsOpen(false);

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
          // First concept starts unlocked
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
    <div className="flex min-h-screen items-center justify-center p-4 bg-slate-50 text-surface-900">
      <div className="w-full max-w-lg">
        {/* Hero */}
        <div className="mb-8 text-center">
          <h1 className="mb-2 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
            <span className="gradient-text">EduCity</span>
          </h1>
          <p className="text-lg font-medium text-surface-600">
            Build your knowledge, build your city 🏙️
          </p>
        </div>

        {/* Setup Form */}
        <div className="glass-card p-8 min-h-[420px] flex flex-col justify-center shadow-xl border border-white/60">
          {isLoading ? (
            <CityLoader message="Architecting your curriculum..." />
          ) : (
            <>
              <h2 className="mb-6 text-center font-display text-2xl font-bold text-surface-900">
                Start Your Learning Journey
              </h2>

              <div className="space-y-5">
                {/* Grade Selection */}
                <div>
                  <label
                    htmlFor="grade-select"
                    className="mb-1.5 block text-sm font-semibold text-surface-700"
                  >
                    Your Grade Level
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
                  <p id="grade-help" className="mt-1.5 text-xs text-surface-500">
                    Adapts complexity of explanations and questions.
                  </p>
                </div>

                {/* Custom Styled Subject Dropdown */}
                <div ref={dropdownRef} className="relative">
                  <label
                    htmlFor="subject-input"
                    className="mb-1.5 block text-sm font-semibold text-surface-700"
                  >
                    Subject to Learn
                  </label>
                  <div className="relative">
                    <input
                      id="subject-input"
                      type="text"
                      value={subject}
                      onFocus={() => setIsOpen(true)}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        setIsOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleStart();
                        } else if (e.key === 'Escape') {
                          setIsOpen(false);
                        }
                      }}
                      placeholder="e.g. Physics, World History, Biology..."
                      className="input pr-10"
                      disabled={isLoading}
                      maxLength={100}
                      aria-describedby="subject-help"
                      autoComplete="off"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setIsOpen(!isOpen)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-700 p-1 transition-colors"
                      aria-label="Toggle subject list"
                    >
                      <span className={`inline-block transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                        ▼
                      </span>
                    </button>
                  </div>

                  {/* Dropdown Menu */}
                  {isOpen && (
                    <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-surface-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl animate-fade-in custom-scrollbar">
                      {filteredSubjects.length > 0 ? (
                        filteredSubjects.map((item) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => handleSelectSubject(item.name)}
                            className="flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-primary-50 hover:text-primary-700"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-lg" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span className="font-semibold text-surface-800">
                                {item.name}
                              </span>
                            </div>
                            <span className="text-xs text-surface-400 font-medium">
                              {item.category}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-sm text-surface-600">
                          <p className="font-medium">
                            Press Enter or "Build My City" to generate a curriculum for{' '}
                            <span className="font-bold text-primary-600">"{subject}"</span>
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Pick Badges */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-surface-500 mr-1">
                      Quick picks:
                    </span>
                    {['Physics', 'Biology', 'Space Exploration', 'Computer Science'].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleSelectSubject(item)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-all ${
                          subject === item
                            ? 'bg-primary-500 text-white shadow-sm'
                            : 'bg-white border border-surface-200 text-surface-700 hover:border-primary-400 hover:text-primary-600 shadow-2xs'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                  <p id="subject-help" className="mt-2 text-xs text-surface-500">
                    Type any custom subject — AI will generate a tailored curriculum on the fly.
                  </p>
                </div>

                {/* Error Banner */}
                {error && (
                  <div
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700"
                    role="alert"
                  >
                    <p className="font-semibold">Something went wrong</p>
                    <p className="mt-1 text-xs text-red-600">{error}</p>
                    <button
                      onClick={handleStart}
                      className="mt-2 text-xs font-bold text-red-700 underline hover:text-red-800"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  onClick={handleStart}
                  disabled={isLoading || !subject.trim()}
                  className="btn-primary w-full text-base py-3 shadow-md"
                >
                  <span aria-hidden="true">🏗️</span>
                  Build My City
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-surface-500">
          Powered by AI — your custom city is generated in real-time
        </p>
      </div>
    </div>
  );
}
