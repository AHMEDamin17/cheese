// MUST be the very first line to disable agents-core tracing natively before any modules load
process.env.OPENAI_AGENTS_DISABLE_TRACING = 'true';

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { environment } from './config/environment';
import { errorHandler } from './middleware/errorHandler';
import { openaiRateLimiter } from './middleware/rateLimiter';
import { requireUser } from './middleware/identity';
import { connectDB } from './config/mongodb';
import { configureOpenAIAgents } from './agents';
import { logger } from './utils/logger';
import { startGracefulShutdown } from './utils/shutdown';

// Import routes
import listRoutes from './api/lists/routes';
import wordRoutes from './api/words/routes';
import learnRoutes from './api/learn/routes';
import quizRoutes from './api/quiz/routes';
import templateRoutes from './api/templates/routes';
import preferencesRoutes from './api/preferences/routes';
import imageDescriptionRoutes from './api/image-description/routes';
import vocabularyRoutes from './api/vocabulary/routes';
import languageValidationRoutes from './api/language-validation/routes';
import audioRoutes from './api/audio/routes';
import voiceRoutes from './api/voice/routes';

const app = express();

// Global middleware
app.use(helmet());
const allowedOrigins = [
  'http://localhost:5173',
  'https://localhost:5173',
  'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean) as string[];

app.use(cors({
  origin: (origin, callback) => {
    // Allow same-origin / no-origin (curl, server-to-server) and the allowlist.
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      // Do NOT throw here (a thrown Error routes to errorHandler and yields a 500).
      // Returning false silently denies the cross-origin request.
      callback(null, false);
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Liveness/healthcheck — no auth, no DB dependency, for orchestrators & load balancers.
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', env: environment.nodeEnv });
});

// Apply rate limiter only to OpenAI-powered routes
app.use('/api/learn', openaiRateLimiter);
app.use('/api/quiz', openaiRateLimiter);
app.use('/api/describe', openaiRateLimiter);
app.use('/api/vocabulary', openaiRateLimiter);
app.use('/api/language-validation', openaiRateLimiter);
app.use('/api/audio', openaiRateLimiter); // Audio routes use ElevenLabs API
app.use('/api/voice', openaiRateLimiter); // Voice routes use OpenAI Realtime API

// Require a valid (and, when configured, signed) user identity for all /api routes.
app.use('/api', requireUser);

// Routes
app.use('/api/lists', listRoutes);
app.use('/api/lists', wordRoutes);
app.use('/api/learn', learnRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/describe', imageDescriptionRoutes);
app.use('/api/vocabulary', vocabularyRoutes);
app.use('/api/language-validation', languageValidationRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/voice', voiceRoutes);

// Error handling
app.use(errorHandler);

// Process-level safety nets: never let an unhandled rejection or thrown
// exception in a background task kill the process silently. Log structured
// diagnostics; only exit on uncaughtException (Node's contract for that signal).
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection.', { reason: String(reason) });
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception — exiting.', { error: err.message, stack: err.stack });
  process.exit(1);
});

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const PORT = environment.port;

  // Configure OpenAI agents and connect to MongoDB
  Promise.all([
    configureOpenAIAgents(),
    connectDB()
  ]).then(() => {
    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT} in ${environment.nodeEnv} mode`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        // Previously this block killed whatever process held the port and
        // rebound. That can terminate an unrelated service in a shared host.
        // Fail loudly instead and let orchestration decide.
        logger.error(`Port ${PORT} is already in use. Aborting start.`, { code: err.code });
        process.exit(1);
      } else {
        logger.error('Server error.', { error: err.message });
        process.exit(1);
      }
    });

    // Graceful shutdown on deploy/restart signals.
    process.on('SIGTERM', () => startGracefulShutdown(server, 'SIGTERM'));
    process.on('SIGINT', () => startGracefulShutdown(server, 'SIGINT'));
  }).catch(error => {
    logger.error('Failed to initialize application.', { error: String(error) });
    process.exit(1);
  });
}

export default app;
