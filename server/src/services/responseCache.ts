/**
 * EduCity Server — Response Cache
 *
 * In-memory LRU cache for EXPLANATION responses only.
 *
 * WHAT IS CACHED:
 * - Explanations — repeating a good grade-level explanation is efficient
 * - Curriculum trees — per (subject, gradeLevel) session
 *
 * WHAT IS NEVER CACHED:
 * - Assessment questions — must be fresh every request (spec requirement)
 * - Feedback — must be specific to the student's actual answer
 * - Remediation — must provide a fresh perspective each time
 *
 * This is the correct Efficiency tradeoff: avoid redundant API calls
 * where reuse is appropriate, while ensuring adaptive content stays fresh.
 */

interface CacheEntry<T> {
  value: T;
  createdAt: number;
  accessedAt: number;
}

export class ResponseCache<T = string> {
  private cache = new Map<string, CacheEntry<T>>();
  private readonly maxSize: number;
  private readonly ttlMs: number;

  /**
   * @param maxSize - Maximum number of entries before LRU eviction
   * @param ttlMinutes - Time-to-live in minutes (default: 30)
   */
  constructor(maxSize: number = 100, ttlMinutes: number = 30) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMinutes * 60 * 1000;
  }

  /**
   * Generates a cache key from components.
   */
  static key(...parts: (string | number)[]): string {
    return parts.map(String).join(':');
  }

  /**
   * Gets a cached value if it exists and hasn't expired.
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // Check TTL
    if (Date.now() - entry.createdAt > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }

    // Update access time for LRU
    entry.accessedAt = Date.now();
    return entry.value;
  }

  /**
   * Sets a value in the cache. Evicts LRU entries if at capacity.
   */
  set(key: string, value: T): void {
    // Evict if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }

    this.cache.set(key, {
      value,
      createdAt: Date.now(),
      accessedAt: Date.now(),
    });
  }

  /**
   * Checks if a key exists and is not expired.
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Removes the least recently used entry.
   */
  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache) {
      if (entry.accessedAt < oldestTime) {
        oldestTime = entry.accessedAt;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /** Current number of entries */
  get size(): number {
    return this.cache.size;
  }

  /** Clears all entries */
  clear(): void {
    this.cache.clear();
  }
}

// ─── Singleton Caches ───────────────────────────────────────────────────────────

/** Cache for concept explanations — keyed by (conceptId, gradeLevel, style) */
export const explanationCache = new ResponseCache<string>(100, 30);

/** Cache for curriculum trees — keyed by (subject, gradeLevel) */
export const curriculumCache = new ResponseCache<string>(20, 60);
