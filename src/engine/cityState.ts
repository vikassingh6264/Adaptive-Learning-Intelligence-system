/**
 * EduCity Engine — City State Management
 *
 * Pure reducer and helper functions for managing city state.
 * Maps concept mastery → building visual state.
 * Fully decoupled from UI and specific subjects.
 *
 * Building type assignment uses a deterministic hash — it's a UI concern,
 * not subject content. The building's label/appearance context comes
 * from the live concept title.
 */

import {
  type CityState,
  type CityAction,
  type BuildingState,
  type Concept,
  type ConceptStatus,
  type BuildingType,
  BUILDING_TYPES,
  ENGINE_CONFIG,
} from './types';

/**
 * Assigns a building type based on concept ID using a deterministic hash.
 * This is a UI rendering concern — not subject-specific content.
 *
 * @param conceptId - The concept's unique ID
 * @returns One of the fixed building type categories
 */
export function assignBuildingType(conceptId: string): BuildingType {
  let hash = 0;
  for (let i = 0; i < conceptId.length; i++) {
    const char = conceptId.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return BUILDING_TYPES[Math.abs(hash) % BUILDING_TYPES.length]!;
}

/**
 * Calculates grid position for a building based on its index.
 * Creates a balanced grid layout.
 *
 * @param index - Building index in the list
 * @param totalBuildings - Total number of buildings
 * @returns Row and column position
 */
export function calculateBuildingPosition(
  index: number,
  totalBuildings: number,
): { row: number; col: number } {
  const cols = Math.max(3, Math.ceil(Math.sqrt(totalBuildings)));
  const rows = Math.ceil(totalBuildings / cols);
  
  // Center the grid around (0,0) for the 3D scene
  const row = Math.floor(index / cols) - Math.floor(rows / 2);
  const col = (index % cols) - Math.floor(cols / 2);
  
  return { row, col };
}

/**
 * Recalculates aggregate counts from building states.
 * Pure function — returns a new state object.
 */
function recalculateCounts(state: CityState): CityState {
  const counts = { mastered: 0, 'in-progress': 0, decayed: 0, locked: 0, totalScore: 0 };

  for (const b of state.buildings) {
    counts[b.status]++;
    counts.totalScore += b.masteryScore;
  }

  const nonLocked = state.buildings.filter((b) => b.status !== 'locked').length;

  const overallMastery = nonLocked > 0 ? Math.round(counts.totalScore / nonLocked) : 0;

  let weather: 'sunny' | 'normal' | 'stormy' = 'normal';
  if (counts.decayed > 0 || (nonLocked > 0 && overallMastery < 30)) {
    weather = 'stormy';
  } else if (overallMastery > 70 && counts.decayed === 0) {
    weather = 'sunny';
  }

  return {
    ...state,
    masteredCount: counts.mastered,
    inProgressCount: counts['in-progress'],
    decayedCount: counts.decayed,
    lockedCount: counts.locked,
    overallMastery,
    weather,
  };
}

/**
 * Creates the initial city state from a list of concepts.
 *
 * @param concepts - Generated curriculum concepts
 * @returns Initial city state with buildings positioned in a grid
 */
export function initializeCityState(concepts: readonly Concept[]): CityState {
  const buildings: BuildingState[] = concepts.map((concept, index) => ({
    conceptId: concept.id,
    conceptTitle: concept.title,
    buildingType: concept.buildingType || assignBuildingType(concept.id),
    status: concept.status,
    masteryScore: concept.masteryScore,
    position: calculateBuildingPosition(index, concepts.length),
  }));

  return recalculateCounts({
    buildings,
    overallMastery: 0,
    totalConcepts: concepts.length,
    masteredCount: 0,
    inProgressCount: 0,
    decayedCount: 0,
    lockedCount: 0,
    weather: 'normal',
  });
}

/**
 * Pure reducer for city state transitions.
 * All city state changes go through this function — single source of truth
 * for how buildings change state.
 *
 * Key invariant: A building is NEVER destroyed. The lowest state is
 * 'decayed' with a score floor of DECAY_FLOOR (positive-only failure state).
 */
export function cityStateReducer(
  state: CityState,
  action: CityAction,
): CityState {
  switch (action.type) {
    case 'INITIALIZE_CITY': {
      return initializeCityState(action.payload.concepts);
    }

    case 'UPDATE_MASTERY': {
      const { conceptId, newScore, newStatus } = action.payload;
      const updatedBuildings = state.buildings.map((building) =>
        building.conceptId === conceptId
          ? { ...building, masteryScore: newScore, status: newStatus }
          : building,
      );
      return recalculateCounts({ ...state, buildings: updatedBuildings });
    }

    case 'UNLOCK_CONCEPT': {
      const { conceptId } = action.payload;
      const updatedBuildings = state.buildings.map((building) =>
        building.conceptId === conceptId && building.status === 'locked'
          ? {
              ...building,
              status: 'in-progress' as ConceptStatus,
              masteryScore: 0,
            }
          : building,
      );
      return recalculateCounts({ ...state, buildings: updatedBuildings });
    }

    case 'DECAY_CONCEPT': {
      const { conceptId } = action.payload;
      const updatedBuildings = state.buildings.map((building) => {
        if (building.conceptId !== conceptId) return building;
        const decayedScore = Math.max(
          ENGINE_CONFIG.DECAY_FLOOR,
          building.masteryScore - ENGINE_CONFIG.DECAY_RATE_PER_DAY,
        );
        return {
          ...building,
          status: 'decayed' as ConceptStatus,
          masteryScore: decayedScore,
        };
      });
      return recalculateCounts({ ...state, buildings: updatedBuildings });
    }

    case 'REPAIR_CONCEPT': {
      const { conceptId } = action.payload;
      const updatedBuildings = state.buildings.map((building) =>
        building.conceptId === conceptId && building.status === 'decayed'
          ? { ...building, status: 'in-progress' as ConceptStatus }
          : building,
      );
      return recalculateCounts({ ...state, buildings: updatedBuildings });
    }

    default:
      return state;
  }
}

/**
 * Checks which concepts should be unlocked based on prerequisites.
 * A concept is unlockable when ALL its prerequisites have been mastered.
 *
 * @param concepts - Full list of curriculum concepts
 * @param cityState - Current city state
 * @returns IDs of newly unlockable concepts
 */
export function getUnlockableConcepts(
  concepts: readonly Concept[],
  cityState: CityState,
): string[] {
  const masteredIds = new Set(
    cityState.buildings
      .filter((b) => b.status === 'mastered')
      .map((b) => b.conceptId),
  );

  return concepts
    .filter((concept) => {
      if (concept.status !== 'locked') return false;
      return concept.prerequisites.every((prereqId) =>
        masteredIds.has(prereqId),
      );
    })
    .map((concept) => concept.id);
}
