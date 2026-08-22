import { describe, it, expect } from 'vitest';
import { ResponseCache } from '../responseCache';

describe('ResponseCache (LRU & TTL Caching)', () => {
  it('generates consistent, normalized cache keys', () => {
    const key1 = ResponseCache.key('Physics', 8, 'standard');
    const key2 = ResponseCache.key('physics', '8', 'standard');
    expect(key1).toBe('physics:8:standard');
    expect(key2).toBe('physics:8:standard');
  });

  it('stores and retrieves cached entries', () => {
    const cache = new ResponseCache(10, 5);
    cache.set('key1', 'Sample explanation content');
    expect(cache.get('key1')).toBe('Sample explanation content');
  });

  it('respects TTL expiration', async () => {
    // 0.001 minutes = 60 milliseconds
    const cache = new ResponseCache(10, 0.001);
    cache.set('tempKey', 'Will expire soon');
    expect(cache.get('tempKey')).toBe('Will expire soon');

    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(cache.get('tempKey')).toBeNull();
  });

  it('evicts least recently used items when max capacity is reached', () => {
    const cache = new ResponseCache(2, 60); // max 2 items
    cache.set('a', 'alpha');
    cache.set('b', 'beta');

    // Access 'a' so 'b' becomes the oldest
    expect(cache.get('a')).toBe('alpha');

    // Insert 'c', which should evict 'b'
    cache.set('c', 'gamma');

    expect(cache.get('a')).toBe('alpha');
    expect(cache.get('b')).toBeNull();
    expect(cache.get('c')).toBe('gamma');
  });

  it('reports accurate cache statistics', () => {
    const cache = new ResponseCache(5, 60);
    cache.set('item1', 'data1');
    cache.get('item1'); // hit
    cache.get('nonexistent'); // miss

    const stats = cache.stats();
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.size).toBe(1);
    expect(stats.hitRate).toBe(0.5);
  });
});
