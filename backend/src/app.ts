// MUST be the very first line to disable agents-core tracing natively before any modules load
process.env.OPENAI_AGENTS_DISABLE_TRACING = 'true';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { environment } from './config/environment';
import { errorHandler } from './middleware/errorHandler';
import { openaiRateLimiter } from './middleware/rateLimiter';
import { connectDB } from './config/mongodb';
import { configureOpenAIAgents } from './agents';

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
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Apply rate limiter only to OpenAI-powered routes
app.use('/api/learn', openaiRateLimiter);
app.use('/api/quiz', openaiRateLimiter);
app.use('/api/describe', openaiRateLimiter);
app.use('/api/vocabulary', openaiRateLimiter);
app.use('/api/language-validation', openaiRateLimiter);
app.use('/api/audio', openaiRateLimiter); // Audio routes use ElevenLabs API
app.use('/api/voice', openaiRateLimiter); // Voice routes use OpenAI Realtime API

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

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const PORT = environment.port;
  
  // Configure OpenAI agents and connect to MongoDB
  Promise.all([
    configureOpenAIAgents(),
    connectDB()
  ]).then(() => {
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT} in ${environment.nodeEnv} mode`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Killing existing process and retrying...`);
        // Use a child_process to kill the process on the port and retry
        const { exec } = require('child_process');
        const cmd = process.platform === 'win32'
          ? `for /f "tokens=5" %a in ('netstat -ano ^| findstr :${PORT}') do taskkill /F /PID %a`
          : `fuser -k ${PORT}/tcp`;
        exec(cmd, () => {
          setTimeout(() => {
            server.close();
            app.listen(PORT, () => {
              console.log(`Server running on port ${PORT} in ${environment.nodeEnv} mode (after retry)`);
            });
          }, 1000);
        });
      } else {
        console.error('Server error:', err);
        process.exit(1);
      }
    });
  }).catch(error => {
    console.error('Failed to initialize application:', error);
    process.exit(1);
  });
}

export default app;