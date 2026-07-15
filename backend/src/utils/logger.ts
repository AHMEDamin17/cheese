/**
 * Lightweight structured logger.
 *
 * A thin wrapper over console with level prefixes and ISO timestamps. Kept
 * dependency-free for Phase 1; Phase 2 swaps the implementation for pino
 * (structured JSON, levels, transports) without changing call sites that use
 * this surface.
 */
type Level = 'error' | 'warn' | 'info' | 'debug';

const LEVEL_PRIORITY: Record<Level, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const configuredLevel: Level = (process.env.LOG_LEVEL as Level) || 'info';

function shouldLog(level: Level): boolean {
  return LEVEL_PRIORITY[level] <= LEVEL_PRIORITY[configuredLevel];
}

function emit(level: Level, message: string, meta?: Record<string, unknown>): void {
  if (!shouldLog(level)) return;
  const ts = new Date().toISOString();
  const metaStr = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](`[${ts}] [${level.toUpperCase()}] ${message}${metaStr}`);
}

export const logger = {
  error: (message: string, meta?: Record<string, unknown>) => emit('error', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => emit('warn', message, meta),
  info: (message: string, meta?: Record<string, unknown>) => emit('info', message, meta),
  debug: (message: string, meta?: Record<string, unknown>) => emit('debug', message, meta),
};
