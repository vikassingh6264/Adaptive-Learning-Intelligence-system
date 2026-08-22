/**
 * EduCity Engine — Core Type Definitions
 *
 * All types for the curriculum data model, mastery tracking,
 * city state, and adaptive learning engine. These types are
 * shared between the engine, state management, and API layers.
 *
 * ZERO HARDCODING: These are structural types only — no subject-specific
 * content is defined here. All content flows through these types at runtime
 * from live LLM calls.
 */

// ─── Visual / UI Categories ────────────────────────────────────────────────────

/** Visual building categories — UI rendering concern only, not subject content */
export type BuildingType = 'school' | 'library' | 'lab' | 'tower' | 'plant';

/** All available building types for assignment */
export const BUILDING_TYPES: readonly BuildingType[] = [
  'school', 'library', 'lab', 'tower', 'plant',
] as const;

// ─── Concept & Curriculum Model ─────────────────────────────────────────────────

/** Concept learning status */
export type ConceptStatus = 'locked' | 'in-progress' | 'mastered' | 'decayed';

/** Difficulty levels for adaptive content */
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

/** Explanation style based on student performance */
export type ExplanationStyle = 'simplified' | 'standard' | 'advanced';

/** A single concept in the curriculum tree */
export interface Concept {
  readonly id: string;
  readonly title: string;
  readonly topicId: string;
  readonly prerequisites: readonly string[];
  readonly gradeLevel: number;
  masteryScore: number;
  buildingType: BuildingType;
  status: ConceptStatus;
  lastAttemptAt: number | null;
  lastMasteredAt: number | null;
  attemptCount: number;
}

/** A topic containing multiple concepts */
export interface Topic {
  readonly id: string;
  readonly title: string;
  readonly subjectId: string;
  readonly concepts: Concept[];
}

/** Visual theme for the subject's architecture */
export interface SubjectTheme {
  readonly name: string;
  readonly buildingEmojis: Record<BuildingType, string>;
}

/** The full subject curriculum */
export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly gradeLevel: number;
  readonly topics: Topic[];
  readonly theme: SubjectTheme;
}

// ─── Assessment Model ───────────────────────────────────────────────────────────

/** Question types in an assessment */
export type QuestionType = 'mcq' | 'fill-in-blank' | 'short-scenario';

/** A single assessment question — always generated live by LLM */
export interface AssessmentQuestion {
  readonly id: string;
  readonly type: QuestionType;
  readonly question: string;
  readonly options?: readonly string[];
  readonly correctAnswer: string;
  readonly difficulty: DifficultyLevel;
  readonly hint?: string;
}

/** Result of a single question attempt */
export interface AttemptResult {
  readonly questionId: string;
  readonly conceptId: string;
  readonly isCorrect: boolean;
  readonly difficulty: DifficultyLevel;
  readonly studentAnswer: string;
  readonly timestamp: number;
}

// ─── City State Model ───────────────────────────────────────────────────────────

/** A building in the city — visual representation of a concept */
export interface BuildingState {
  readonly conceptId: string;
  readonly conceptTitle: string;
  readonly buildingType: BuildingType;
  status: ConceptStatus;
  masteryScore: number;
  readonly position: { readonly row: number; readonly col: number };
}

/** Complete city state — aggregate view of all buildings */
export interface CityState {
  readonly buildings: readonly BuildingState[];
  readonly overallMastery: number;
  readonly totalConcepts: number;
  readonly masteredCount: number;
  readonly inProgressCount: number;
  readonly decayedCount: number;
  readonly lockedCount: number;
  readonly weather: 'sunny' | 'normal' | 'stormy';
}

/** City state reducer actions */
export type CityAction =
  | { readonly type: 'INITIALIZE_CITY'; readonly payload: { readonly concepts: Concept[] } }
  | { readonly type: 'UPDATE_MASTERY'; readonly payload: { readonly conceptId: string; readonly newScore: number; readonly newStatus: ConceptStatus } }
  | { readonly type: 'UNLOCK_CONCEPT'; readonly payload: { readonly conceptId: string } }
  | { readonly type: 'DECAY_CONCEPT'; readonly payload: { readonly conceptId: string } }
  | { readonly type: 'REPAIR_CONCEPT'; readonly payload: { readonly conceptId: string } };

// ─── Student & Tracking Model ───────────────────────────────────────────────────

/** Student profile */
export interface StudentProfile {
  readonly id: string;
  readonly gradeLevel: number;
  readonly subject: string;
  readonly createdAt: number;
}

/** Mastery record for knowledge tracking */
export interface MasteryRecord {
  readonly conceptId: string;
  readonly conceptTitle: string;
  score: number;
  status: ConceptStatus;
  readonly attempts: AttemptResult[];
  lastUpdated: number;
}

// ─── Engine Configuration ───────────────────────────────────────────────────────

/**
 * Static engine configuration constants.
 * These are the ONLY hardcoded values — they define engine behavior,
 * not content. All content is generated live by the LLM.
 */
export const ENGINE_CONFIG = {
  /** Score threshold for mastery status (0-100) */
  MASTERY_THRESHOLD: 80,
  /** Score below which a concept is considered struggling */
  STRUGGLE_THRESHOLD: 40,
  /** Days after which an untouched mastered concept starts decaying */
  DECAY_DAYS: 3,
  /** Points lost per day past the decay threshold */
  DECAY_RATE_PER_DAY: 5,
  /** Minimum score after decay — never destroys a building (positive-only) */
  DECAY_FLOOR: 30,
  /** Weight of correctness in scoring formula */
  CORRECTNESS_WEIGHT: 0.6,
  /** Weight of difficulty multiplier in scoring formula */
  DIFFICULTY_WEIGHT: 0.25,
  /** Weight of recency in scoring formula */
  RECENCY_WEIGHT: 0.15,
  /** Consecutive struggles before triggering easier content */
  CONSECUTIVE_STRUGGLES_THRESHOLD: 2,
  /** Consecutive masteries before offering harder content / skip-ahead */
  CONSECUTIVE_MASTERIES_THRESHOLD: 2,
  /** Maximum recent attempts to consider for scoring */
  MAX_RECENT_ATTEMPTS: 10,
} as const;
