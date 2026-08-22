# EduCity

EduCity is a gamified adaptive learning web application built for the **Google for Developers PromptWars hackathon** under the challenge **"Adaptive Learning Intelligence System."**

## Overview

Students (grades 6–12) learn any subject by building a virtual city. Each concept in the curriculum maps to a building in the city. Students get an AI-generated explanation, complete an interactive check (assessment), and receive real-time feedback. 
Correct mastery unlocks and upgrades buildings; weak areas show mild decay and trigger AI-generated remediation ("repair quests"). The city acts as a live visual representation of the learner's knowledge state.

**All content is generated live by the Groq API (openai/gpt-oss-120b). There is zero hardcoded subject matter.**

## Architecture

```mermaid
graph TD
    A["Student Browser<br/>(React + TypeScript)"] -->|"fetch /api/llm/*"| B["Express Backend<br/>(Node.js + TypeScript)"]
    B -->|"Bearer token auth"| C["Groq API<br/>(openai/gpt-oss-120b)"]
    
    A -->|"state"| D["React Context<br/>+ useReducer"]
    D -->|"persist"| E["IndexedDB<br/>(client-side)"]
    
    B -->|"cache"| F["In-Memory LRU Cache"]
    
    subgraph "Pure Engine (no API calls)"
        G["masteryScoring.ts"]
        H["difficultyAdapter.ts"]
        I["cityState.ts"]
    end
    
    D --> G
    D --> H
    D --> I
```

## Running Locally

1. Install dependencies for both client and server:
   ```bash
   npm install
   cd server
   npm install
   ```

2. Add your Groq API key:
   - Copy `.env.example` to `.env` in both the root and `server/` directories.
   - Set `GROQ_API_KEY=gsk_your-key-here`

3. Start the dev servers:
   ```bash
   # Start the Express backend (runs on port 3001)
   cd server
   npm run dev
   
   # In a new terminal, start the Vite frontend (runs on port 5173)
   npm run dev
   ```

4. Open `http://localhost:5173` in your browser.

## Evaluation Criteria Mapping

This project was built to satisfy the 6 hackathon judging criteria:

| Criterion | Implementation & Files |
|---|---|
| **Code Quality** | TypeScript is used exclusively. The architecture is modular: pure engine logic (`/engine`), API layer (`/api`), and UI components (`/components`). Inputs/outputs are validated using Zod. |
| **Security** | Backend proxy pattern is used. The API key is securely stored in the Express backend and NEVER exposed to the client. Inputs are sanitized (`inputSanitizer.ts`) and routes are rate-limited (`rateLimiter.ts`). |
| **Efficiency** | `responseCache.ts` implements an explanation-only LRU caching strategy (quiz questions are never cached, per requirement). SSE streaming is used for explanations (`stream-explanation`) for perceived zero-latency. |
| **Testing** | Pure engine logic is unit-tested (`src/engine/__tests__`). See `TESTING.md` for more details. |
| **Accessibility** | Semantic HTML structure, `aria-labels` on all interactive elements (buildings, assessment buttons), WCAG AA compliant contrast colors, and keyboard navigability (`tabIndex`, `onKeyDown`). |
| **Problem Statement Alignment** | Fully implements the "Adaptive Learning Intelligence System": interactive learning loop (`LearningFlow.tsx`), knowledge tracking (`MasteryDashboard.tsx`), adaptive content difficulty (`difficultyAdapter.ts`), and gamified motivation (`CityView.tsx`). |
