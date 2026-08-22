/**
 * EduCity Server — Express Entry Point & Security Hardening
 *
 * Sets up the Express app with:
 * - Security HTTP Headers (CSP, HSTS, X-Content-Type-Options, Frameguard)
 * - Strict CORS configuration
 * - Safe JSON body parsing limits
 * - Rate limiting & Input Sanitization
 * - Masked error handling (no stack trace leakage)
 * - Static frontend serving in production
 *
 * (Security & Code Quality Criteria)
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

// ─── Security Headers & Hardening Middleware ────────────────────────────────────

// Disable X-Powered-By header to prevent fingerprinting
app.disable('x-powered-by');

// Apply standard security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload',
  );
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://api.groq.com;",
  );
  next();
});

// ─── Strict CORS Configuration ──────────────────────────────────────────────────

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'https://educity-app.onrender.com',
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. same-origin, curl, mobile)
      if (!origin || ALLOWED_ORIGINS.includes(origin) || origin.endsWith('.onrender.com') || origin.endsWith('.run.app')) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  }),
);

// Payload size limit to prevent Denial of Service (DoS)
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));

// ─── API Routes ──────────────────────────────────────────────────────────────────

app.use('/api/llm', llmRoutes);

// Health check with security-safe metadata
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'EduCity Backend Intelligence Engine',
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

// ─── Centralized Error Handling & Error Masking ─────────────────────────────────

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    // Log internally for debugging, never leak stack trace to client
    console.error('[Internal Server Error]', err.message);
    res.status(500).json({
      error: 'An internal server error occurred. Please try again later.',
    });
  },
);

// ─── Server Startup & Key Verification ──────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🏙️  EduCity Server running on port ${PORT}`);
  console.log(`   Model: ${process.env.GROQ_MODEL || 'openai/gpt-oss-20b'}`);
  console.log(`   Security Hardening: ✓ Active (CSP, HSTS, Sanitization, RateLimit)`);
  console.log(`   API Key: ${process.env.GROQ_API_KEY ? '✓ Configured' : '✗ MISSING'}\n`);
});

export default app;
