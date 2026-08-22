/**
 * EduCity — City Loader Animation
 * 
 * A thematic loading component that shows a city being constructed.
 */
import React from 'react';

interface CityLoaderProps {
  message?: string;
}

export default function CityLoader({ message = 'Generating your city...' }: CityLoaderProps) {
  return (
    <div className="flex flex-col items-center justify-center p-8 animate-fade-in" aria-busy="true">
      {/* Animated City Graphic */}
      <div className="relative h-32 w-32 mb-6">
        {/* Base line */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-surface-700 rounded" />
        
        {/* Building 1 (Left) */}
        <div 
          className="absolute bottom-1 left-4 w-6 bg-gradient-to-t from-primary-600 to-primary-400 rounded-t-sm"
          style={{ height: '40%', animation: 'growUp 1.5s ease-in-out infinite alternate', transformOrigin: 'bottom' }}
        />
        
        {/* Building 2 (Center) */}
        <div 
          className="absolute bottom-1 left-12 w-8 bg-gradient-to-t from-accent-600 to-accent-400 rounded-t-sm"
          style={{ height: '70%', animation: 'growUp 2s ease-in-out infinite alternate 0.3s', transformOrigin: 'bottom' }}
        />
        
        {/* Building 3 (Right) */}
        <div 
          className="absolute bottom-1 left-22 w-5 bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-sm"
          style={{ height: '50%', animation: 'growUp 1.7s ease-in-out infinite alternate 0.6s', transformOrigin: 'bottom' }}
        />

        {/* Floating knowledge blocks */}
        <div 
          className="absolute top-2 left-10 w-2 h-2 bg-white rounded-sm animate-float"
          style={{ animationDelay: '0s' }}
        />
        <div 
          className="absolute top-8 left-24 w-2 h-2 bg-primary-200 rounded-sm animate-float"
          style={{ animationDelay: '0.5s' }}
        />
        <div 
          className="absolute top-12 left-2 w-2 h-2 bg-accent-200 rounded-sm animate-float"
          style={{ animationDelay: '1s' }}
        />
      </div>

      <div className="text-center">
        <p className="font-display font-bold text-surface-800 text-lg animate-pulse-soft">
          {message}
        </p>
        <p className="text-surface-600 text-sm mt-1">
          Laying the foundation of knowledge...
        </p>
      </div>

      {/* Inline styles for custom animations that don't need to pollute tailwind config */}
      <style>{`
        @keyframes growUp {
          0% { transform: scaleY(0.1); filter: brightness(0.8); }
          100% { transform: scaleY(1); filter: brightness(1.2); }
        }
      `}</style>
    </div>
  );
}
