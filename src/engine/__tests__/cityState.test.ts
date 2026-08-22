import { describe, it, expect } from 'vitest';
import { initializeCityState, cityStateReducer, getUnlockableConcepts } from '../cityState';
import type { Concept, CityState, CityAction } from '../types';

describe('City State Reducer', () => {
  const concepts: Concept[] = [
    {
      id: 'c1',
      title: 'Concept 1',
      topicId: 't1',
      gradeLevel: 8,
      prerequisites: [],
      masteryScore: 0,
      status: 'in-progress',
      buildingType: 'school',
      lastAttemptAt: null,
      lastMasteredAt: null,
      attemptCount: 0
    },
    {
      id: 'c2',
      title: 'Concept 2',
      topicId: 't1',
      gradeLevel: 8,
      prerequisites: ['c1'],
      masteryScore: 0,
      status: 'locked',
      buildingType: 'library',
      lastAttemptAt: null,
      lastMasteredAt: null,
      attemptCount: 0
    }
  ];

  it('initializes correctly', () => {
    const state = initializeCityState(concepts);
    expect(state.totalConcepts).toBe(2);
    expect(state.inProgressCount).toBe(1);
    expect(state.lockedCount).toBe(1);
    expect(state.overallMastery).toBe(0);
    expect(state.buildings.length).toBe(2);
    expect(state.buildings[0].status).toBe('in-progress');
    expect(state.buildings[1].status).toBe('locked');
  });

    it('updates mastery and calculates overall stats', () => {
      const initialState = initializeCityState(concepts);
      const action: CityAction = {
        type: 'UPDATE_MASTERY',
        payload: { conceptId: 'c1', newScore: 100, newStatus: 'mastered' }
      };
      
      const state = cityStateReducer(initialState, action);
      expect(state.buildings[0].status).toBe('mastered');
      expect(state.buildings[0].masteryScore).toBe(100);
      expect(state.overallMastery).toBe(100); 
      expect(state.masteredCount).toBe(1);
      expect(state.inProgressCount).toBe(0);
    });

  it('unlocks concepts when prerequisites are met', () => {
    const initialState = initializeCityState(concepts);
    const state1 = cityStateReducer(initialState, {
      type: 'UPDATE_MASTERY',
      payload: { conceptId: 'c1', newScore: 100, newStatus: 'mastered' }
    });

    const unlockable = getUnlockableConcepts(
      [
        { ...concepts[0], status: 'mastered', masteryScore: 100 },
        concepts[1]
      ],
      state1
    );
    expect(unlockable).toContain('c2');

    const state2 = cityStateReducer(state1, {
      type: 'UNLOCK_CONCEPT',
      payload: { conceptId: 'c2' }
    });
    
    expect(state2.buildings.find(b => b.conceptId === 'c2')?.status).toBe('in-progress');
    expect(state2.lockedCount).toBe(0);
    expect(state2.inProgressCount).toBe(1);
  });

  it('decays and repairs concepts', () => {
    const initialState = initializeCityState(concepts);
    const state1 = cityStateReducer(initialState, {
      type: 'UPDATE_MASTERY',
      payload: { conceptId: 'c1', newScore: 100, newStatus: 'mastered' }
    });
    
    // Decay
    const state2 = cityStateReducer(state1, {
      type: 'DECAY_CONCEPT',
      payload: { conceptId: 'c1' }
    });
    expect(state2.decayedCount).toBe(1);
    expect(state2.masteredCount).toBe(0);
    expect(state2.buildings[0].status).toBe('decayed');

    // Repair
    const state3 = cityStateReducer(state2, {
      type: 'REPAIR_CONCEPT',
      payload: { conceptId: 'c1' }
    });
    expect(state3.decayedCount).toBe(0);
    expect(state3.inProgressCount).toBe(1);
    expect(state3.buildings[0].status).toBe('in-progress');
  });
});
