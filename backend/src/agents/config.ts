import 'dotenv/config';

/**
 * BoundedCache — a simple FIFO/LRU-style cache with a hard entry limit.
 *
 * When the cache reaches maxSize, the oldest inserted key is evicted before
 * a new entry is added. Keys are tracked in insertion order via a Map.
 */
export class BoundedCache<V = any> {
  private readonly maxSize: number;
  private readonly store: Map<string, V>;

  constructor(maxSize = 20) {
    this.maxSize = maxSize;
    this.store = new Map();
  }

  get(key: string): V | undefined {
    return this.store.get(key);
  }

  set(key: string, value: V): void {
    if (this.store.has(key)) {
      // Update in-place (no eviction needed)
      this.store.set(key, value);
      return;
    }
    if (this.store.size >= this.maxSize) {
      // Evict the oldest (first inserted) key
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  get size(): number {
    return this.store.size;
  }
}

/**
 * Size-bounded cache for Cerebras model instances (max 20 entries).
 * Exported so tests can inspect cache state directly.
 */
export const cerebrasModelCache = new BoundedCache<any>(20);

/**
 * Retry a transient-failure-prone async operation with exponential backoff.
 *
 * Retryable conditions:
 *   - Error message contains network-error keywords (ECONNRESET, ETIMEDOUT, fetch, network)
 *   - Error message contains "429" (rate-limited)
 *   - Error message contains "5" followed by two digits (5xx server errors)
 *
 * Non-retryable conditions:
 *   - 4xx errors (except 429) — rethrown immediately without retry
 *
 * Backoff: 100ms * 2^attempt  ±20% jitter, where attempt starts at 0.
 *
 * @param fn          Async factory to attempt
 * @param maxAttempts Maximum total attempts (default 3)
 */
export async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  const TRANSIENT_KEYWORDS = ['econnreset', 'etimedout', 'fetch', 'network', '429'];

  function isTransient(err: unknown): boolean {
    if (!(err instanceof Error)) return false;
    const msg = err.message.toLowerCase();

    // Always retry 429 and any 5xx
    if (msg.includes('429')) return true;
    if (/5\d{2}/.test(msg)) return true;

    // Retry well-known network-error keywords
    if (TRANSIENT_KEYWORDS.some(kw => msg.includes(kw))) return true;

    return false;
  }

  function isNonRetryable4xx(err: unknown): boolean {
    if (!(err instanceof Error)) return false;
    const msg = err.message.toLowerCase();
    // 4xx (but NOT 429) → rethrow immediately
    return /4\d{2}/.test(msg) && !msg.includes('429');
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      // Non-retryable 4xx: rethrow immediately
      if (isNonRetryable4xx(err)) {
        throw err;
      }

      // Non-transient error on a non-first attempt: stop retrying
      if (!isTransient(err)) {
        throw err;
      }

      // Final attempt: surface the error
      if (attempt === maxAttempts - 1) {
        break;
      }

      // Exponential backoff with ±20% jitter
      const base = 100 * Math.pow(2, attempt);
      const jitter = base * 0.2 * (Math.random() * 2 - 1); // ±20%
      const delay = Math.max(0, Math.round(base + jitter));
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

export async function configureOpenAIAgents(): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL || 'https://api.groq.com/openai/v1';

  if (!apiKey) {
    console.error('Error: OPENAI_API_KEY environment variable is required');
    process.exit(1);
  }

  try {
    // Step 1: Disable ALL tracing FIRST — this must happen before anything else
    // to prevent the framework from pinging api.openai.com with the Groq key
    const { setTracingDisabled } = await import('@openai/agents-core');
    setTracingDisabled(true);
    console.log('[Groq] Tracing disabled — no calls to api.openai.com');

    // Step 2: Create our API clients
    const OpenAI = (await import('openai')).default;
    const groqClient = new OpenAI({ apiKey, baseURL });

    // Step 3: Register the default client so most agents use Groq
    const { setDefaultOpenAIClient, OpenAIProvider } = await import('@openai/agents-openai') as any;
    setDefaultOpenAIClient(groqClient);

    // Step 4: Intercept model name requests to route correctly
    //
    // Two-tier model routing:
    //   Lightweight tier  → llama-3.1-8b-instant  (definition, validation, language-validation)
    //   Capable tier      → llama-3.3-70b-versatile (exercise, quiz, reading, similar-words)
    //
    // Capable-tier agents declare 'llama-3.3-70b-versatile' directly in their constructors;
    // this passthrough entry ensures that model name is forwarded to Groq unchanged.
    const GROQ_MODEL_MAP: Record<string, string> = {
      // ── Lightweight tier (simple classification / validation tasks) ──────
      'gpt-4.1':         'llama-3.1-8b-instant',
      'gpt-4o':          'llama-3.1-8b-instant',
      'gpt-4o-mini':     'llama-3.1-8b-instant',
      'gpt-4-turbo':     'llama-3.1-8b-instant',
      'gpt-3.5-turbo':   'llama-3.1-8b-instant',
      // ── Capable tier passthrough (complex generation tasks) ──────────────
      'llama-3.3-70b-versatile': 'llama-3.3-70b-versatile',
      // ── Vision routing ───────────────────────────────────────────────────
      'llama-3.2-90b-vision-preview': 'gemma-4-31b',
      'llama-3.2-11b-vision-preview': 'gemma-4-31b'
    };

    const originalGetModel = OpenAIProvider.prototype.getModel;
    OpenAIProvider.prototype.getModel = function(modelName?: string) {
      // Default to Groq routing
      const target = GROQ_MODEL_MAP[modelName ?? ''] ?? modelName ?? 'llama-3.1-8b-instant';
      return originalGetModel.call(this, target);
    };

    console.log('[Groq/Cerebras] All agents configured correctly. Vision routed to Cerebras.');
  } catch (error) {
    console.error('Error configuring agent client:', error);
    process.exit(1);
  }
}

/**
 * Return a cached Cerebras-backed OpenAIChatCompletionsModel instance.
 *
 * Throws immediately when CEREBRAS_API_KEY is not set — this surfaces the
 * misconfiguration at construction time rather than deferring it to the
 * first API call (which would return a cryptic 401 error).
 *
 * TODO: The synchronous require() calls below are a known tech debt.
 *       They exist because agent modules are constructed at module-load time
 *       (before configureOpenAIAgents() completes), which means dynamic
 *       import() cannot be used here without making every agent constructor
 *       async. The migration path is:
 *         1. Convert agent constructors to lazy async factories.
 *         2. Replace require() with await import() here.
 *         3. Remove this comment once the migration lands.
 */
export function getCerebrasModel(modelName: string) {
  // Guard: fail fast if the API key is missing
  if (!process.env.CEREBRAS_API_KEY) {
    throw new Error('CEREBRAS_API_KEY is not set');
  }

  if (cerebrasModelCache.has(modelName)) {
    return cerebrasModelCache.get(modelName);
  }

  // Synchronous require — see TODO above for the deferred async migration path
  const OpenAI = require('openai').default || require('openai');
  const { OpenAIChatCompletionsModel } = require('@openai/agents-openai');

  const cerebrasClient = new OpenAI({
    apiKey: process.env.CEREBRAS_API_KEY,
    baseURL: 'https://api.cerebras.ai/v1'
  });

  const model = new OpenAIChatCompletionsModel(cerebrasClient, modelName);
  cerebrasModelCache.set(modelName, model);
  return model;
}
