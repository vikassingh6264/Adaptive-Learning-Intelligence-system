/**
 * EduCity — Building Component
 *
 * Individual building card representing a concept.
 * Visual state changes based on concept status:
 * - locked: greyed out, padlock icon
 * - in-progress: blue glow, construction icon
 * - mastered: green glow, star badge
 * - decayed: amber dim, repair icon
 *
 * Uses SVG for the building icon and CSS for state transitions.
 * Fully keyboard accessible.
 */

import { memo } from 'react';
import type { BuildingState, BuildingType, SubjectTheme } from '../../engine/types';

interface BuildingProps {
  building: BuildingState;
  theme?: SubjectTheme;
  onClick: () => void;
}

/** SVG icons for each building type */
const BUILDING_ICONS: Record<BuildingType, string> = {
  school: '🏫',
  library: '📚',
  lab: '🔬',
  tower: '🏛️',
  plant: '🌱',
};

/** Status-based styles */
const STATUS_STYLES = {
  locked: {
    card: 'opacity-50 cursor-not-allowed border-surface-700',
    glow: '',
    badge: 'badge-locked',
    icon: '🔒',
    label: 'Locked',
  },
  'in-progress': {
    card: 'cursor-pointer border-blue-500/30 hover:border-blue-400/50 hover:shadow-blue-500/20 hover:shadow-lg',
    glow: 'shadow-blue-500/10 shadow-md',
    badge: 'badge-progress',
    icon: '🏗️',
    label: 'In Progress',
  },
  mastered: {
    card: 'cursor-pointer border-emerald-500/30 hover:border-emerald-400/50 hover:shadow-emerald-500/20 hover:shadow-lg',
    glow: 'shadow-emerald-500/10 shadow-md',
    badge: 'badge-mastered',
    icon: '⭐',
    label: 'Mastered',
  },
  decayed: {
    card: 'cursor-pointer border-amber-500/30 hover:border-amber-400/50 hover:shadow-amber-500/20 hover:shadow-lg animate-pulse-soft',
    glow: 'shadow-amber-500/10 shadow-md',
    badge: 'badge-decayed',
    icon: '🔧',
    label: 'Needs Repair',
  },
} as const;

function BuildingComponent({ building, theme, onClick }: BuildingProps) {
  const styles = STATUS_STYLES[building.status];
  const isInteractive = building.status !== 'locked';

  return (
    <div
      role="listitem"
      className={`glass-card relative flex flex-col items-center p-4 transition-all duration-300 ${styles.card} ${styles.glow}`}
      onClick={isInteractive ? onClick : undefined}
      onKeyDown={(e) => {
        if (isInteractive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      tabIndex={isInteractive ? 0 : -1}
      aria-label={`${building.conceptTitle} — ${styles.label}, mastery ${building.masteryScore}%`}
      aria-disabled={!isInteractive}
    >
      {/* Status badge */}
      <span className={`absolute -top-1 -right-1 ${styles.badge}`}>
        <span aria-hidden="true">{styles.icon}</span>
        <span className="sr-only">{styles.label}</span>
      </span>

      {/* Building icon */}
      <div className="mb-3 text-4xl" aria-hidden="true" title={theme?.name ? `${theme.name} architecture` : undefined}>
        {theme?.buildingEmojis?.[building.buildingType] || BUILDING_ICONS[building.buildingType]}
      </div>

      {/* Concept title */}
      <h3 className="mb-2 text-center text-sm font-semibold leading-tight text-surface-800">
        {building.conceptTitle}
      </h3>

      {/* Mastery bar */}
      {building.status !== 'locked' && (
        <div className="mt-auto w-full">
          <div className="progress-bar">
            <div
              className={`progress-fill ${
                building.status === 'mastered'
                  ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                  : building.status === 'decayed'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                  : 'bg-gradient-to-r from-blue-400 to-blue-500'
              }`}
              style={{ width: `${building.masteryScore}%` }}
              role="progressbar"
              aria-valuenow={building.masteryScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${building.conceptTitle} mastery: ${building.masteryScore}%`}
            />
          </div>
          <p className="mt-1 text-center text-xs text-surface-700">
            {building.masteryScore}%
          </p>
        </div>
      )}

      {/* Locked overlay */}
      {building.status === 'locked' && (
        <p className="mt-auto text-xs text-surface-600">
          Complete prerequisites
        </p>
      )}
    </div>
  );
}

const Building = memo(BuildingComponent);
export default Building;
