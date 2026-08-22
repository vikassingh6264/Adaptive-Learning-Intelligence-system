/**
 * EduCity — Explanation Panel
 *
 * Displays AI-generated concept explanations with real SSE streaming.
 * Text appears word-by-word from the Groq API for perceived speed.
 * Supports repair mode (fresh remediation) vs normal explanation.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { streamExplanation, generateRemediation } from '../../api/llmApi';
import type { DifficultyLevel, ExplanationStyle } from '../../engine/types';

interface ExplanationPanelProps {
  conceptId: string;
  conceptTitle: string;
  gradeLevel: number;
  explanationStyle: ExplanationStyle;
  isRepairMode: boolean;
  recentPerformance: Array<{ isCorrect: boolean; difficulty: DifficultyLevel }>;
  onDone: () => void;
}

export default function ExplanationPanel({
  conceptId,
  conceptTitle,
  gradeLevel,
  explanationStyle,
  isRepairMode,
  recentPerformance,
  onDone,
}: ExplanationPanelProps) {
  const [fullText, setFullText] = useState('');
  const [displayedText, setDisplayedText] = useState('');
  const [isStreaming, setIsStreaming] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remediationData, setRemediationData] = useState<{
    keyPoints: string[];
    practiceHint: string;
  } | null>(null);
  const textRef = useRef<HTMLDivElement>(null);

  // Smooth typewriter effect: catches up to fullText character by character
  useEffect(() => {
    if (displayedText.length >= fullText.length) return;

    // Calculate dynamic typing speed: faster if far behind, steady otherwise
    const lag = fullText.length - displayedText.length;
    const stepSize = lag > 80 ? 4 : lag > 30 ? 2 : 1;
    const delay = lag > 80 ? 5 : lag > 30 ? 10 : 15;

    const timer = setTimeout(() => {
      setDisplayedText(fullText.slice(0, displayedText.length + stepSize));
    }, delay);

    return () => clearTimeout(timer);
  }, [displayedText, fullText]);

  useEffect(() => {
    setFullText('');
    setDisplayedText('');
    setIsStreaming(true);

    if (isRepairMode) {
      // Repair mode — use non-streaming remediation endpoint
      generateRemediation({
        conceptTitle,
        conceptId,
        gradeLevel,
        previousMasteryScore: 50,
        weakAreas: [],
      })
        .then((result) => {
          setFullText(result.explanation);
          setRemediationData({
            keyPoints: result.keyPoints,
            practiceHint: result.practiceHint,
          });
          setIsStreaming(false);
        })
        .catch((err: Error) => {
          setError(err.message);
          setIsStreaming(false);
        });
      return;
    }

    // Normal mode — SSE streaming
    const stream = streamExplanation({
      conceptTitle,
      conceptId,
      gradeLevel,
      explanationStyle,
      recentPerformance,
    });

    stream.onChunk((chunk) => {
      setFullText((prev) => prev + chunk);
    });

    stream.onDone(() => {
      setIsStreaming(false);
    });

    stream.onError((errMsg) => {
      setError(errMsg);
      setIsStreaming(false);
    });

    stream.start();

    return () => {
      stream.abort();
    };
  }, [conceptId, conceptTitle, gradeLevel, explanationStyle, isRepairMode, recentPerformance]);

  // Auto-scroll as text streams in
  useEffect(() => {
    if (textRef.current) {
      textRef.current.scrollTop = textRef.current.scrollHeight;
    }
  }, [displayedText]);

  const handleRetry = useCallback(() => {
    setFullText('');
    setDisplayedText('');
    setError(null);
    setIsStreaming(true);
    // Re-trigger the effect by remounting — simplest approach
    window.location.reload();
  }, []);

  if (error) {
    return (
      <div className="glass-card p-6" role="alert">
        <h2 className="mb-2 text-lg font-semibold text-red-300">
          Failed to load explanation
        </h2>
        <p className="mb-4 text-sm text-red-400">{error}</p>
        <button onClick={handleRetry} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="border-b border-surface-700/50 px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">
            {isRepairMode ? '🔧' : '📖'}
          </span>
          <h2 className="font-display text-lg font-bold text-surface-900">
            {isRepairMode ? 'Repair Quest' : 'Learn'}
          </h2>
          {isStreaming && (
            <span className="ml-auto flex items-center gap-1.5 text-xs text-primary-400">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary-400" aria-hidden="true" />
              Generating...
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div
        ref={textRef}
        className="custom-scrollbar max-h-[50vh] overflow-y-auto px-6 py-5"
      >
        {displayedText ? (
          <div className="prose prose-invert prose-sm max-w-none">
            {displayedText.split('\n').map((paragraph, i) => (
              <p key={i} className="mb-3 leading-relaxed text-surface-700">
                {paragraph}
              </p>
            ))}
          </div>
        ) : (
          // Skeleton loader while waiting for first chunk
          <div className="space-y-3" aria-label="Loading explanation">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`skeleton h-4 ${i === 4 ? 'w-3/4' : 'w-full'}`} />
            ))}
          </div>
        )}

        {/* Remediation extras (repair mode only) */}
        {remediationData && !isStreaming && displayedText.length >= fullText.length && (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg bg-primary-500/10 p-4">
              <h3 className="mb-2 font-semibold text-primary-300">
                🔑 Key Points
              </h3>
              <ul className="space-y-1">
                {remediationData.keyPoints.map((point, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-surface-700"
                  >
                    <span className="mt-1 text-primary-400" aria-hidden="true">•</span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-accent-500/10 p-4">
              <h3 className="mb-1 font-semibold text-accent-300">
                💡 Practice Hint
              </h3>
              <p className="text-sm text-surface-700">
                {remediationData.practiceHint}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Continue button */}
      {!isStreaming && displayedText && (
        <div className="border-t border-surface-700/50 px-6 py-4">
          <button onClick={onDone} className="btn-primary w-full">
            I'm Ready to Practice →
          </button>
        </div>
      )}
    </div>
  );
}
