/**
 * EduCity Server — Express Entry Point
 *
 * Sets up the Express app with:
 * - CORS configuration
 * - JSON body parsing
 * - LLM routes mounted at /api/llm
 * - Error handling
 *
 * The API key is loaded from .env — never exposed to the client.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import llmRoutes from './routes/llm.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ──────────────────────────────────────────────────────────────────

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
  }),
);

app.use(express.json({ limit: '10kb' }));

// ─── API Routes ──────────────────────────────────────────────────────────────────

app.use('/api/llm', llmRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  });
});

// ─── Static Frontend Serving (Production / Cloud Run) ───────────────────────────

const distPath = path.resolve(__dirname, '../../dist');
app.use(express.static(distPath));

// Fallback to index.html for client-side routing
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      next();
    }
  });
});

// ─── Error Handling ─────────────────────────────────────────────────────────────

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  },
);

// ─── Start ──────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🏙️  EduCity Server running at http://localhost:${PORT}`);
  console.log(`   Model: ${process.env.GROQ_MODEL || 'openai/gpt-oss-20b'}`);
  console.log(`   API Key: ${process.env.GROQ_API_KEY ? '✓ configured' : '✗ MISSING'}\n`);
});

export default app;
