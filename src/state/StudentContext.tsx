/**
 * EduCity Client — State Management
 *
 * React Context + useReducer for all student state.
 * Single source of truth for:
 * - Student profile (grade, subject)
 * - Generated curriculum tree
 * - Mastery scores per concept
 * - City state (building states)
 * - Current learning session
 *
 * State is persisted to IndexedDB via the persistence layer.
 */

import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useMemo,
} from 'react';
import type {
  Concept,
  Subject,
  AttemptResult,
  CityState,
  ConceptStatus,
  DifficultyLevel,
  MasteryRecord,
  StudentProfile,
} from '../engine/types';
import { initializeCityState, cityStateReducer, getUnlockableConcepts } from '../engine/cityState';
import { calculateMasteryScore, applyDecay, getStatusFromScore } from '../engine/masteryScoring';
import { getNextDifficulty, getExplanationStyle } from '../engine/difficultyAdapter';
import { ENGINE_CONFIG } from '../engine/types';
import { saveState, loadState } from './persistence';

// ─── State Shape ────────────────────────────────────────────────────────────────

export interface StudentState {
  /** Student profile — set during setup */
  profile: StudentProfile | null;
  /** Generated curriculum */
  subject: Subject | null;
  /** All concepts flattened from curriculum */
  concepts: Concept[];
  /** Mastery records indexed by concept ID */
  masteryRecords: Record<string, MasteryRecord>;
  /** City visualization state */
  cityState: CityState;
  /** Current learning concept ID */
  currentConceptId: string | null;
  /** Current difficulty level */
  currentDifficulty: DifficultyLevel;
  /** Whether curriculum is loading */
  isLoading: boolean;
  /** Global error message */
  error: string | null;
}

const initialState: StudentState = {
  profile: null,
  subject: null,
  concepts: [],
  masteryRecords: {},
  cityState: {
    buildings: [],
    overallMastery: 0,
    totalConcepts: 0,
    masteredCount: 0,
    inProgressCount: 0,
    decayedCount: 0,
    lockedCount: 0,
    weather: 'normal',
  },
  currentConceptId: null,
  currentDifficulty: 'medium',
  isLoading: false,
  error: null,
};

// ─── Actions ────────────────────────────────────────────────────────────────────

export type StudentAction =
  | { type: 'SET_PROFILE'; payload: StudentProfile }
  | { type: 'SET_CURRICULUM'; payload: { subject: Subject; concepts: Concept[] } }
  | { type: 'SET_CURRENT_CONCEPT'; payload: string | null }
  | { type: 'RECORD_ATTEMPT'; payload: AttemptResult }
  | { type: 'UNLOCK_CONCEPTS'; payload: string[] }
  | { type: 'APPLY_DECAY'; payload: { conceptId: string; now: number } }
  | { type: 'START_REPAIR'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'RESTORE_STATE'; payload: StudentState }
  | { type: 'CLEAR_STATE' };

// ─── Reducer ────────────────────────────────────────────────────────────────────

function studentReducer(state: StudentState, action: StudentAction): StudentState {
  switch (action.type) {
    case 'SET_PROFILE':
      return { ...state, profile: action.payload };

    case 'SET_CURRICULUM': {
      const { subject, concepts } = action.payload;
      const cityState = initializeCityState(concepts);
      const masteryRecords: Record<string, MasteryRecord> = {};
      for (const concept of concepts) {
        masteryRecords[concept.id] = {
          conceptId: concept.id,
          conceptTitle: concept.title,
          score: 0,
          status: concept.status,
          attempts: [],
          lastUpdated: Date.now(),
        };
      }
      return {
        ...state,
        subject,
        concepts,
        cityState,
        masteryRecords,
        isLoading: false,
      };
    }

    case 'SET_CURRENT_CONCEPT':
      return { ...state, currentConceptId: action.payload };

    case 'RECORD_ATTEMPT': {
      const attempt = action.payload;
      const record = state.masteryRecords[attempt.conceptId];
      if (!record) return state;

      const updatedAttempts = [...record.attempts, attempt].slice(
        -ENGINE_CONFIG.MAX_RECENT_ATTEMPTS,
      );
      const newScore = calculateMasteryScore(updatedAttempts, record.score);
      const newStatus: ConceptStatus =
        newScore >= ENGINE_CONFIG.MASTERY_THRESHOLD ? 'mastered' : 'in-progress';
      const newDifficulty = getNextDifficulty(updatedAttempts, state.currentDifficulty);

      const updatedRecord: MasteryRecord = {
        ...record,
        score: newScore,
        status: newStatus,
        attempts: updatedAttempts,
        lastUpdated: Date.now(),
      };

      const updatedConcepts = state.concepts.map((c) =>
        c.id === attempt.conceptId
          ? {
              ...c,
              masteryScore: newScore,
              status: newStatus,
              lastAttemptAt: attempt.timestamp,
              lastMasteredAt:
                newStatus === 'mastered' ? attempt.timestamp : c.lastMasteredAt,
              attemptCount: c.attemptCount + 1,
            }
          : c,
      );

      const updatedCityState = cityStateReducer(state.cityState, {
        type: 'UPDATE_MASTERY',
        payload: { conceptId: attempt.conceptId, newScore, newStatus },
      });

      // Auto-unlock concepts whose prerequisites are now met
      let finalCityState = updatedCityState;
      if (newStatus === 'mastered') {
        const unlockable = getUnlockableConcepts(updatedConcepts, updatedCityState);
        for (const id of unlockable) {
          finalCityState = cityStateReducer(finalCityState, {
            type: 'UNLOCK_CONCEPT',
            payload: { conceptId: id },
          });
        }
      }

      return {
        ...state,
        concepts: updatedConcepts,
        masteryRecords: { ...state.masteryRecords, [attempt.conceptId]: updatedRecord },
        cityState: finalCityState,
        currentDifficulty: newDifficulty,
      };
    }

    case 'UNLOCK_CONCEPTS': {
      let updatedCityState = state.cityState;
      const updatedConcepts = state.concepts.map((c) => {
        if (action.payload.includes(c.id) && c.status === 'locked') {
          updatedCityState = cityStateReducer(updatedCityState, {
            type: 'UNLOCK_CONCEPT',
            payload: { conceptId: c.id },
          });
          return { ...c, status: 'in-progress' as ConceptStatus };
        }
        return c;
      });
      return { ...state, concepts: updatedConcepts, cityState: updatedCityState };
    }

    case 'APPLY_DECAY': {
      const { conceptId, now } = action.payload;
      const concept = state.concepts.find((c) => c.id === conceptId);
      if (!concept || concept.status !== 'mastered') return state;

      const decayedScore = applyDecay(concept.masteryScore, concept.lastMasteredAt, now);
      if (decayedScore >= concept.masteryScore) return state;

      const hasDecayed = decayedScore < ENGINE_CONFIG.MASTERY_THRESHOLD;
      const newStatus = getStatusFromScore(decayedScore, false, hasDecayed);

      const updatedConcepts = state.concepts.map((c) =>
        c.id === conceptId ? { ...c, masteryScore: decayedScore, status: newStatus } : c,
      );

      const updatedCityState = hasDecayed
        ? cityStateReducer(state.cityState, { type: 'DECAY_CONCEPT', payload: { conceptId } })
        : cityStateReducer(state.cityState, {
            type: 'UPDATE_MASTERY',
            payload: { conceptId, newScore: decayedScore, newStatus },
          });

      const record = state.masteryRecords[conceptId];
      const updatedRecords = record
        ? {
            ...state.masteryRecords,
            [conceptId]: { ...record, score: decayedScore, status: newStatus, lastUpdated: now },
          }
        : state.masteryRecords;

      return {
        ...state,
        concepts: updatedConcepts,
        cityState: updatedCityState,
        masteryRecords: updatedRecords,
      };
    }

    case 'START_REPAIR': {
      const conceptId = action.payload;
      const updatedConcepts = state.concepts.map((c) =>
        c.id === conceptId ? { ...c, status: 'in-progress' as ConceptStatus } : c,
      );
      const updatedCityState = cityStateReducer(state.cityState, {
        type: 'REPAIR_CONCEPT',
        payload: { conceptId },
      });
      const record = state.masteryRecords[conceptId];
      const updatedRecords = record
        ? {
            ...state.masteryRecords,
            [conceptId]: { ...record, status: 'in-progress' as ConceptStatus, lastUpdated: Date.now() },
          }
        : state.masteryRecords;

      return {
        ...state,
        concepts: updatedConcepts,
        cityState: updatedCityState,
        masteryRecords: updatedRecords,
        currentConceptId: conceptId,
      };
    }

    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };

    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };

    case 'RESTORE_STATE':
      return action.payload;

    case 'CLEAR_STATE':
      return initialState;

    default:
      return state;
  }
}

// ─── Context ────────────────────────────────────────────────────────────────────

interface StudentContextValue {
  state: StudentState;
  dispatch: React.Dispatch<StudentAction>;
  /** Helper: get the current concept object */
  currentConcept: Concept | null;
  /** Helper: get explanation style for current concept */
  currentExplanationStyle: ReturnType<typeof getExplanationStyle>;
  /** Helper: get mastery record for a concept */
  getMasteryRecord: (conceptId: string) => MasteryRecord | null;
}

const StudentContext = createContext<StudentContextValue | null>(null);

// ─── Provider ───────────────────────────────────────────────────────────────────

export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(studentReducer, initialState);

  // Persist state to IndexedDB on changes
  useEffect(() => {
    if (state.profile) {
      saveState(state).catch(console.error);
    }
  }, [state]);

  // Restore state on mount
  useEffect(() => {
    loadState()
      .then((saved) => {
        if (saved) {
          dispatch({ type: 'RESTORE_STATE', payload: saved });
        }
      })
      .catch(console.error);
  }, []);

  // Check for decay on mount and periodically
  useEffect(() => {
    if (state.concepts.length === 0) return;

    const checkDecay = () => {
      const now = Date.now();
      for (const concept of state.concepts) {
        if (concept.status === 'mastered' && concept.lastMasteredAt) {
          dispatch({ type: 'APPLY_DECAY', payload: { conceptId: concept.id, now } });
        }
      }
    };

    checkDecay();
    const interval = setInterval(checkDecay, 60 * 1000); // Check every minute
    return () => clearInterval(interval);
  }, [state.concepts]);

  const currentConcept = useMemo(
    () => state.concepts.find((c) => c.id === state.currentConceptId) ?? null,
    [state.concepts, state.currentConceptId],
  );

  const currentExplanationStyle = useMemo(() => {
    if (!state.currentConceptId) return 'standard' as const;
    const record = state.masteryRecords[state.currentConceptId];
    return getExplanationStyle(record?.attempts ?? []);
  }, [state.currentConceptId, state.masteryRecords]);

  const getMasteryRecord = useCallback(
    (conceptId: string): MasteryRecord | null => {
      return state.masteryRecords[conceptId] ?? null;
    },
    [state.masteryRecords],
  );

  const value = useMemo(
    () => ({
      state,
      dispatch,
      currentConcept,
      currentExplanationStyle,
      getMasteryRecord,
    }),
    [state, dispatch, currentConcept, currentExplanationStyle, getMasteryRecord],
  );

  return (
    <StudentContext.Provider value={value}>{children}</StudentContext.Provider>
  );
}

// ─── Hook ───────────────────────────────────────────────────────────────────────

export function useStudent(): StudentContextValue {
  const context = useContext(StudentContext);
  if (!context) {
    throw new Error('useStudent must be used within a StudentProvider');
  }
  return context;
}
