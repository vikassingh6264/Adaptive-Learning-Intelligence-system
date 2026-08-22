# Testing EduCity

This project uses **Vitest** for unit and integration testing.

## Test Suites

The test suite is divided into logical boundaries to ensure core business logic is tested independently of UI components.

1. **Engine Tests (`src/engine/__tests__/`)**
   - Pure functions, no side effects, no API calls.
   - `masteryScoring.test.ts`: Tests the weighted mastery formula and time-based decay.
   - `difficultyAdapter.test.ts`: Tests the adaptive difficulty logic (rules for upgrading/downgrading difficulty and explanation style).
   - `cityState.test.ts`: Tests the reducer that transitions building states based on mastery score updates, handles decay, and unlocks prerequisites.

2. **Integration Tests (`src/engine/__tests__/integration.test.ts`)**
   - Tests the complete learning loop end-to-end, mocking API calls, to ensure the state flows correctly from setup -> learning -> assessment -> feedback -> city update.

3. **Server Tests (`server/src/__tests__/`)**
   - `promptBuilder.test.ts`: Tests prompt templates enforce structural rules and JSON formatting.
   - `inputSanitizer.test.ts`: Validates injection protection logic.

## Running Tests

To run the full suite:

```bash
npm run test
```

To run only the engine tests:

```bash
npm run test -- src/engine
```

To run with coverage:

```bash
npm run test -- --coverage
```

## Interpreting Results

- A failure in `src/engine/` means the core adaptive logic or gamification rules are broken.
- A failure in `server/src/` means prompt construction or input validation is failing.
- A failure in `integration.test.ts` means the UI flow orchestrator (or state transitions) is failing to connect the pieces.
