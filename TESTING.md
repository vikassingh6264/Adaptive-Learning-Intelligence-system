# Testing EduCity

EduCity employs **Vitest** for unit and integration testing across both the client-side domain engine and the server-side security proxy.

---

## Test Suites (30 Automated Tests)

### 1. Client Engine Tests (`src/engine/__tests__/`) — 20 Tests
- **`masteryScoring.test.ts` (9 tests)**: Validates weighted mastery score calculations, score floors, time-based cognitive decay, and positive-only progression.
- **`difficultyAdapter.test.ts` (7 tests)**: Tests adaptive difficulty promotions/demotions, streak evaluation, and dynamic explanation styles.
- **`cityState.test.ts` (4 tests)**: Tests the pure reducer for building state transitions, prerequisite unlocking, decay statuses, and aggregate mastery metrics.

### 2. Server Security & Cache Tests (`server/src/`) — 10 Tests
- **`middleware/__tests__/inputSanitizer.test.ts` (5 tests)**: Validates XSS tag stripping, prompt injection neutralization (`[INST]`, system delimiters, override commands), control character removal, and recursive object sanitization.
- **`services/__tests__/responseCache.test.ts` (5 tests)**: Tests monotonic LRU eviction, TTL expiration, cache hit/miss accounting, and normalized key resolution.

---

## Running Tests

Run client tests:
```bash
npm test
```

Run server security tests:
```bash
cd server
npm test
```

Run test coverage analysis:
```bash
npm run test:coverage
```
