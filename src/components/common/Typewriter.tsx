/**
 * EduCity — Typewriter Component
 *
 * Smoothly animates text character-by-character (typewriter effect)
 * for AI-generated explanations, feedback, and questions.
 */

import { useState, useEffect, useRef } from 'react';

interface TypewriterProps {
  text: string;
  speed?: number; // milliseconds per character
  className?: string;
  onComplete?: () => void;
  showCursor?: boolean;
}

export default function Typewriter({
  text,
  speed = 18,
  className = '',
  onComplete,
  showCursor = true,
}: TypewriterProps) {
  const [displayedLength, setDisplayedLength] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    setDisplayedLength(0);
    if (!text) return;

    let currentIndex = 0;
    const interval = setInterval(() => {
      currentIndex += 1;
      setDisplayedLength(currentIndex);

      if (currentIndex >= text.length) {
        clearInterval(interval);
        if (onCompleteRef.current) {
          onCompleteRef.current();
        }
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed]);

  const isTyping = displayedLength < text.length;
  const visibleText = text.slice(0, displayedLength);

  return (
    <span className={className}>
      {visibleText}
      {showCursor && isTyping && (
        <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-primary-500 animate-pulse rounded-sm" />
      )}
    </span>
  );
}
