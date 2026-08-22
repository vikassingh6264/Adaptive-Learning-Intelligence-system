/**
 * EduCity Client — Persistence Layer
 *
 * IndexedDB persistence behind a simple interface (IStorage pattern).
 * Saves/loads the entire student state so progress survives page reloads.
 *
 * Abstracted so it could swap to a server-backed store later
 * without changing the rest of the application.
 */

import { openDB, type IDBPDatabase } from 'idb';
import type { StudentState } from './StudentContext';

const DB_NAME = 'educity';
const DB_VERSION = 1;
const STORE_NAME = 'student-state';
const STATE_KEY = 'current';

// ─── Storage Interface ──────────────────────────────────────────────────────────

/**
 * Abstract storage interface — allows swapping IndexedDB for
 * server-backed storage without changing consuming code.
 */
export interface IStorage {
  save(state: StudentState): Promise<void>;
  load(): Promise<StudentState | null>;
  clear(): Promise<void>;
}

// ─── IndexedDB Implementation ───────────────────────────────────────────────────

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Saves student state to IndexedDB.
 * Serializes the entire state as a single JSON value.
 */
export async function saveState(state: StudentState): Promise<void> {
  try {
    const db = await getDB();
    await db.put(STORE_NAME, JSON.parse(JSON.stringify(state)), STATE_KEY);
  } catch (error) {
    console.error('[Persistence] Failed to save state:', error);
  }
}

/**
 * Loads student state from IndexedDB.
 * Returns null if no saved state exists.
 */
export async function loadState(): Promise<StudentState | null> {
  try {
    const db = await getDB();
    const state = await db.get(STORE_NAME, STATE_KEY);
    return (state as StudentState) ?? null;
  } catch (error) {
    console.error('[Persistence] Failed to load state:', error);
    return null;
  }
}

/**
 * Clears all saved state from IndexedDB.
 */
export async function clearState(): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(STORE_NAME, STATE_KEY);
  } catch (error) {
    console.error('[Persistence] Failed to clear state:', error);
  }
}
