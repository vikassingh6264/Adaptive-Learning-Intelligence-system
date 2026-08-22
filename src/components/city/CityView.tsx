/**
 * EduCity — 2D City View
 *
 * Main city visualization showing buildings for each concept.
 * Clicking a building navigates to the learning flow.
 */

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudent } from '../../state/StudentContext';
import Building from './Building';

export default function CityView() {
  const { state } = useStudent();
  const navigate = useNavigate();
  const { cityState, concepts } = state;

  // Sort buildings: in-progress first, then decayed, mastered, locked last
  const sortedBuildings = useMemo(
    () =>
      [...cityState.buildings].sort((a, b) => {
        const statusOrder = {
          'in-progress': 0,
          decayed: 1,
          mastered: 2,
          locked: 3,
        } as const;
        return (statusOrder[a.status] ?? 4) - (statusOrder[b.status] ?? 4);
      }),
    [cityState.buildings],
  );

  const handleBuildingClick = (conceptId: string) => {
    const concept = concepts.find((c) => c.id === conceptId);
    if (!concept || concept.status === 'locked') return;

    if (concept.status === 'decayed') {
      navigate(`/learn/${conceptId}?mode=repair`);
    } else {
      navigate(`/learn/${conceptId}`);
    }
  };

  return (
    <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
      
      {/* Weather overlay for 2D feel */}
      {cityState.weather === 'stormy' && (
        <div className="pointer-events-none fixed inset-0 z-0 mix-blend-multiply bg-slate-400/30 transition-colors duration-1000">
          <div className="absolute inset-0 bg-white/5 animate-[pulseSoft_4s_ease-in-out_infinite]" />
        </div>
      )}
      {cityState.weather === 'sunny' && (
        <div className="pointer-events-none fixed inset-0 z-0 mix-blend-screen transition-opacity duration-1000">
          <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-gradient-to-bl from-accent-400/20 to-transparent rounded-bl-full" />
        </div>
      )}

      {/* Header and Stats */}
      <div className="relative z-10 mb-8">
        <h1 className="font-display text-3xl font-bold text-surface-900 sm:text-4xl">
          <span className="gradient-text">{state.subject?.name}</span> City
        </h1>
        <p className="mt-2 text-surface-600">
          Grade {state.profile?.gradeLevel} • {cityState.totalConcepts} concepts
        </p>

        <div className="mt-6 flex flex-wrap gap-4">
          <div className="glass-card flex items-center gap-2 px-4 py-3">
            <span className="text-2xl" aria-hidden="true">🏆</span>
            <div>
              <p className="text-xs text-surface-700">Overall Mastery</p>
              <p className="text-xl font-bold text-primary-600">
                {cityState.overallMastery}%
              </p>
            </div>
          </div>
          <div className="glass-card flex items-center gap-2 px-4 py-3">
            <span className="text-2xl" aria-hidden="true">✅</span>
            <div>
              <p className="text-xs text-surface-700">Mastered</p>
              <p className="text-xl font-bold text-emerald-600">
                {cityState.masteredCount}
              </p>
            </div>
          </div>
          <div className="glass-card flex items-center gap-2 px-4 py-3">
            <span className="text-2xl" aria-hidden="true">🏗️</span>
            <div>
              <p className="text-xs text-surface-700">In Progress</p>
              <p className="text-xl font-bold text-blue-600">
                {cityState.inProgressCount}
              </p>
            </div>
          </div>
          {cityState.decayedCount > 0 && (
            <div className="glass-card flex items-center gap-2 px-4 py-3 animate-pulse-soft border-amber-400/50">
              <span className="text-2xl" aria-hidden="true">⛈️</span>
              <div>
                <p className="text-xs text-surface-700">Needs Repair</p>
                <p className="text-xl font-bold text-amber-600">
                  {cityState.decayedCount}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* City Grid */}
      <div 
        className="relative z-10 grid gap-6 sm:gap-8" 
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))'
        }}
      >
        {sortedBuildings.map((building) => (
          <Building
            key={building.conceptId}
            building={building}
            theme={state.subject?.theme}
            onClick={() => handleBuildingClick(building.conceptId)}
          />
        ))}
      </div>
    </div>
  );
}
