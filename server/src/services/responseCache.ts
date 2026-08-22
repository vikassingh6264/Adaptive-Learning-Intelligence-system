/**
 * EduCity Server — Response Cache & LRU Caching
 *
 * In-memory LRU cache for EXPLANATION responses and curriculum graphs.
 *
 * WHAT IS CACHED:
 * - Explanations — repeating a grade-level explanation for a concept is efficient
 * - Curriculum trees — per (subject, gradeLevel) session
 *
 * WHAT IS NEVER CACHED:
 * - Assessment questions — freshly generated per request (Spec requirement)
 * - Feedback — specific to the student's actual answer
 * - Remediation — provides a fresh perspective each time
 *
 * (Efficiency criterion)
 */

interface CacheEntry<T> {
  value: T;
  createdAt: number;
  accessSeq: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  maxSize: number;
  hitRate: number;
}

export class ResponseCache<T = string> {
  private cache = new Map<string, CacheEntry<T>>();
  private readonly maxSize: number;
  private readonly ttlMs: number;
  private hitCount = 0;
  private missCount = 0;
  private sequence = 0;

  /**
   * @param maxSize - Maximum number of entries before LRU eviction
   * @param ttlMinutes - Time-to-live in minutes (default: 30)
   */
  constructor(maxSize: number = 100, ttlMinutes: number = 30) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMinutes * 60 * 1000;
  }

  /**
   * Generates a normalized, lowercase cache key from components.
   */
  static key(...parts: (string | number)[]): string {
    return parts.map((p) => String(p).trim().toLowerCase()).join(':');
  }

  /**
   * Gets a cached value if it exists and hasn't expired.
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      this.missCount++;
      return null;
    }

    // Check TTL
    if (Date.now() - entry.createdAt > this.ttlMs) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    // Update access order for LRU
    entry.accessSeq = ++this.sequence;
    this.hitCount++;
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
      accessSeq: ++this.sequence,
    });
  }

  /**
   * Checks if a key exists and is not expired.
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Removes the least recently used entry based on access sequence.
   */
  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestSeq = Infinity;

    for (const [key, entry] of this.cache) {
      if (entry.accessSeq < oldestSeq) {
        oldestSeq = entry.accessSeq;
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
    this.hitCount = 0;
    this.missCount = 0;
    this.sequence = 0;
  }

  /** Returns cache hit/miss statistics */
  stats(): CacheStats {
    const total = this.hitCount + this.missCount;
    return {
      hits: this.hitCount,
      misses: this.missCount,
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: total > 0 ? this.hitCount / total : 0,
    };
  }
}

// ─── Singleton Caches ───────────────────────────────────────────────────────────

/** Cache for concept explanations — keyed by (conceptId, gradeLevel, style) */
export const explanationCache = new ResponseCache<string>(100, 30);

/** Cache for curriculum trees — keyed by (subject, gradeLevel) */
export const curriculumCache = new ResponseCache<string>(20, 60);
