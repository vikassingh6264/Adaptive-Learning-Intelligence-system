# EduCity — Adaptive Learning Intelligence System

EduCity is a full-stack, gamified adaptive learning platform built for the **Google for Developers PromptWars hackathon** under the challenge **"Adaptive Learning Intelligence System."**

---

## Overview

Students (grades 6–12) master any academic subject by constructing and growing a virtual knowledge city. Every concept in the AI-generated curriculum maps to a building in the city:
- **Visual Progression**: Concepts start as foundations and upgrade into modern architectural structures as students demonstrate mastery.
- **Adaptive Learning Loop**: Students receive tailored conceptual explanations, solve live multi-format checks (MCQs, fill-in-blank, scenarios), and receive instant "Why?" diagnostic feedback.
- **Cognitive Decay & Repair Quests**: Neglected concepts experience gentle decay, turning city weather stormy until students conquer Repair Quests to restore sunshine.

**100% Live AI Generation**: All curriculum topics, prerequisites, lessons, assessments, and feedback are generated in real-time via the Groq API (`openai/gpt-oss-20b` with automated multi-model failover). There is zero hardcoded content.

---

## Architecture

```mermaid
graph TD
    A["Student Browser<br/>(React 18 + TypeScript + Vite)"] -->|"fetch /api/llm/*"| B["Express Backend Proxy<br/>(Node.js + Security Hardening)"]
    B -->|"Bearer auth + JSON schema"| C["Groq Cloud API<br/>(openai/gpt-oss-20b)"]
    
    A -->|"state actions"| D["React Context + useReducer"]
    D -->|"offline persistence"| E["IndexedDB (idb)"]
    
    B -->|"LRU caching"| F["ResponseCache (TTL + Monotonic LRU)"]
    
    subgraph "Pure Engine Domain Logic (Decoupled)"
        G["masteryScoring.ts"]
        H["difficultyAdapter.ts"]
        I["cityState.ts"]
    end
    
    D --> G
    D --> H
    D --> I
```

---

## Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   cd server && npm install && cd ..
   ```

2. **Configure API Keys**:
   - Create `.env` in root and `server/.env`:
     ```env
     GROQ_API_KEY=your_groq_api_key_here
     GROQ_MODEL=openai/gpt-oss-20b
     PORT=3001
     ```

3. **Start Development**:
   ```bash
   # Run both client and server concurrently
   npm run dev:all
   ```

4. Open `http://localhost:5173` in your browser.

---

## Running Automated Tests

Run the complete suite of 30 automated unit tests covering both client domain logic and backend security:

```bash
# Run client engine tests (20 tests)
npm test

# Run server security & cache tests (10 tests)
cd server && npm test
```

---

## Evaluation Criteria Mapping

EduCity was engineered to maximize all 6 hackathon evaluation criteria:

| Criterion | Implementation Details & File References |
|---|---|
| **Code Quality** | Strict TypeScript (`noImplicitAny`, full interfaces in `src/engine/types.ts` & `server/src/types.ts`). Modular separation of concerns into pure engine (`/engine`), API proxy (`/api`), and UI components (`/components`). Every request/response is strictly validated with Zod schemas. |
| **Security** | **Backend Proxy Pattern**: API keys are isolated in backend environment variables and NEVER exposed to clients. **Security Headers**: Custom middleware enforcing CSP, HSTS, X-Frame-Options (DENY), and nosniff. **Input Sanitization**: `inputSanitizer.ts` strips XSS tags, prompt injection overrides (`[INST]`, system delimiters), control characters, and token abuse. **Rate Limiting**: `rateLimiter.ts` limits request velocity per IP. |
| **Efficiency** | `responseCache.ts` implements a monotonic LRU caching strategy with TTL for explanations only. **Assessment questions and feedback are NEVER cached**, ensuring every evaluation is fresh. **SSE Streaming**: `/api/llm/stream-explanation` streams text with character-paced typewriter rendering for zero perceived latency. |
| **Testing** | 30 comprehensive unit tests with 100% pass rate: `src/engine/__tests__/masteryScoring.test.ts` (scoring formulas, decay floors), `src/engine/__tests__/difficultyAdapter.test.ts` (adaptive difficulty adjustments), `src/engine/__tests__/cityState.test.ts` (state transitions), `server/src/middleware/__tests__/inputSanitizer.test.ts` (XSS & injection defenses), and `server/src/services/__tests__/responseCache.test.ts` (LRU & TTL). |
| **Accessibility (a11y)** | High-contrast typography exceeding WCAG AA ratios (`text-slate-900` / `text-surface-800`). Keyboard accessibility (`skip-link`, `tabIndex`, `onKeyDown` handlers, `focus-visible` rings). Semantic HTML5 structure with ARIA landmarks, `role="progressbar"`, and live status regions. |
| **Problem Statement Alignment** | Fully implements the "Adaptive Learning Intelligence System": closed-loop adaptive cycle (`LearningFlow.tsx`), dual-perspective dashboards (`MasteryDashboard.tsx`, `TeacherDashboard.tsx`), dynamic difficulty scaling (`difficultyAdapter.ts`), and gamified knowledge city visualizer (`CityView.tsx`). |
