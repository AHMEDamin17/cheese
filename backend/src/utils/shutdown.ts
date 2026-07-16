/**
 * Graceful shutdown — ensures in-flight requests finish and the DB connection
 * and timers are cleaned up when the process receives SIGTERM/SIGINT.
 */
import type { Server } from 'http';
import { closeDB } from '../config/mongodb';
import { logger } from './logger';

let shuttingDown = false;

export function startGracefulShutdown(server: Server, signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info(`Received ${signal}. Shutting down gracefully...`);

  // Force-exit if clean shutdown hangs beyond the timeout.
  const forceTimer = setTimeout(() => {
    logger.error('Forced shutdown after timeout.', { signal });
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  server.close((err) => {
    if (err) {
      logger.error('Error while closing HTTP server.', { error: String(err) });
    } else {
      logger.info('HTTP server closed.');
    }
    closeDB()
      .catch((dbErr) => logger.error('Error closing DB.', { error: String(dbErr) }))
      .finally(() => {
        clearTimeout(forceTimer);
        process.exit(err ? 1 : 0);
      });
  });
}
