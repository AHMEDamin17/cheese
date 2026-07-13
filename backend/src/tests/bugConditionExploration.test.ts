/**
 * Bug Condition Exploration Test
 *
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.15, 1.16**
 *
 * This test MUST FAIL on the current (unfixed) code.
 * Failure is the EXPECTED outcome — it confirms the four bug sub-conditions exist.
 *
 * DO NOT attempt to fix the code or the test when it fails.
 * Once the fix is implemented (Task 3), re-running this same test must PASS.
 *
 * Strategy: test via source-code inspection (reading .ts / .md files directly).
 * This avoids ESM import issues with the @openai/agents package while still
 * precisely detecting each bug condition from the source of truth.
 *
 * Bug categories under test:
 *   A — Schema enforcement silently disabled (outputType commented out)
 *   B — Prompt response-format field names diverge from Zod schemas
 *   C — Wrong model name or insufficient token budget
 *   D — Infrastructure hazards: getCerebrasModel silent-failure; unbounded cache
 */

import * as fs from 'fs';
import * as path from 'path';

// Helper: read a source file relative to the agents directory
function readAgentSource(agentDir: string, filename = 'index.ts'): string {
  return fs.readFileSync(
    path.resolve(__dirname, '..', 'agents', agentDir, filename),
    'utf-8'
  );
}

function readPrompt(agentDir: string): string {
  return readAgentSource(agentDir, 'prompt.md');
}

function readConfigSource(): string {
  return fs.readFileSync(
    path.resolve(__dirname, '..', 'agents', 'config.ts'),
    'utf-8'
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Category A — Schema bypass (outputType commented out in every agent)
// ────────────────────────────────────────────────────────────────────────────
describe('Category A — Schema bypass: outputType commented out', () => {
  /**
   * BUG: Requirement 1.1 — outputType is commented out in every agent constructor,
   * causing silent schema bypass. The line appears as:
   *   // outputType: DefinitionResult,
   * rather than:
   *   outputType: DefinitionResult,
   *
   * These tests assert the ACTIVE (uncommented) form is present.
   * On unfixed code they FAIL; on fixed code they PASS.
   */

  const agentsWithOutputType: Array<{ dir: string; schema: string }> = [
    { dir: 'definition-agent',         schema: 'DefinitionResult' },
    { dir: 'vocabulary-agent',         schema: 'VocabularyResult' },
    { dir: 'exercise-agent',           schema: 'ExerciseResult' },
    { dir: 'similar-words-agent',      schema: 'SimilarWordsResult' },
    { dir: 'reading-agent',            schema: 'ReadingResult' },
    { dir: 'examples-agent',           schema: 'ExamplesResult' },
  ];

  for (const { dir, schema } of agentsWithOutputType) {
    it(`${dir}/index.ts should have outputType: ${schema} uncommented`, () => {
      const src = readAgentSource(dir);
      // Match lines where outputType is actively set (not commented out)
      // A line like `  outputType: FooResult,` with optional whitespace.
      // A commented-out line starts with optional whitespace then //.
      const lines = src.split('\n');
      const activeOutputTypeLine = lines.find(line => {
        const trimmed = line.trimStart();
        return (
          trimmed.startsWith('outputType:') &&
          trimmed.includes(schema)
        );
      });
      // On unfixed code: activeOutputTypeLine is undefined (line is commented) → FAIL
      // On fixed code: activeOutputTypeLine is the uncommented line → PASS
      expect(activeOutputTypeLine).toBeDefined();
    });
  }
});

// ────────────────────────────────────────────────────────────────────────────
// Category B — Prompt-schema field mismatch
// ────────────────────────────────────────────────────────────────────────────
describe('Category B — reading-agent prompt uses old field names (not Zod schema names)', () => {
  let prompt: string;
  let responseFormatSection: string;

  beforeAll(() => {
    prompt = readPrompt('reading-agent');
    const idx = prompt.indexOf('## Response Format');
    responseFormatSection = idx >= 0 ? prompt.slice(idx) : prompt;
  });

  /**
   * BUG: Requirement 1.3 — reading-agent/prompt.md Response Format uses the
   * old keys: "passage", "wordCount", "difficulty".
   * The Zod schema (ReadingResult) expects: "text", "highlighted_words",
   * "word_count", "difficulty_level", "theme".
   */
  it('Response Format should NOT contain the old field "passage"', () => {
    // On unfixed code: FAILS — "passage" is present
    // On fixed code:   PASSES — "passage" replaced with "text"
    expect(responseFormatSection).not.toContain('"passage"');
  });

  it('Response Format should NOT contain the old field "wordCount"', () => {
    expect(responseFormatSection).not.toContain('"wordCount"');
  });

  it('Response Format should NOT contain the old field "difficulty" (bare, not difficulty_level)', () => {
    // Match `"difficulty"` but not `"difficulty_level"`
    expect(responseFormatSection).not.toMatch(/"difficulty"(?!_level)/);
  });

  it('Response Format should contain the correct Zod field "highlighted_words"', () => {
    // On unfixed code: FAILS — field absent
    // On fixed code:   PASSES — field present
    expect(responseFormatSection).toContain('"highlighted_words"');
  });

  it('Response Format should contain the correct Zod field "word_count"', () => {
    expect(responseFormatSection).toContain('"word_count"');
  });

  it('Response Format should contain the correct Zod field "difficulty_level"', () => {
    expect(responseFormatSection).toContain('"difficulty_level"');
  });

  it('Response Format should contain the correct Zod field "theme"', () => {
    expect(responseFormatSection).toContain('"theme"');
  });
});

describe('Category B — examples-agent prompt uses "explanation" instead of "context_note"', () => {
  let responseFormatSection: string;

  beforeAll(() => {
    const prompt = readPrompt('examples-agent');
    const idx = prompt.indexOf('## Response Format');
    responseFormatSection = idx >= 0 ? prompt.slice(idx) : prompt;
  });

  /**
   * BUG: Requirement 1.4 — examples-agent/prompt.md Response Format uses "explanation"
   * while the ExamplesResult Zod schema uses "context_note".
   * Callers accessing .context_note receive undefined.
   */
  it('Response Format should NOT contain the old field "explanation"', () => {
    // On unfixed code: FAILS — "explanation" is present
    // On fixed code:   PASSES — "explanation" replaced with "context_note"
    expect(responseFormatSection).not.toContain('"explanation"');
  });

  it('Response Format should contain the correct Zod field "context_note"', () => {
    // On unfixed code: FAILS — "context_note" is absent
    // On fixed code:   PASSES — field is present
    expect(responseFormatSection).toContain('"context_note"');
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Category C — Wrong model / insufficient token budget
// ────────────────────────────────────────────────────────────────────────────
describe('Category C — vocabularyAgent uses non-existent Cerebras model "zai-glm-4.7"', () => {
  /**
   * BUG: Requirement 1.10 — vocabulary-agent/index.ts calls
   * getCerebrasModel('zai-glm-4.7'). That model does not exist in the
   * Cerebras catalogue.
   *
   * FIX expectation: replace with getCerebrasModel('llama3.3-70b').
   */
  it('vocabulary-agent/index.ts should NOT reference the invalid model "zai-glm-4.7"', () => {
    const src = readAgentSource('vocabulary-agent');
    // On unfixed code: FAILS — "zai-glm-4.7" is present
    // On fixed code:   PASSES — replaced with "llama3.3-70b"
    expect(src).not.toContain('zai-glm-4.7');
  });

  it('vocabulary-agent/index.ts should reference the valid Cerebras model "llama3.3-70b"', () => {
    const src = readAgentSource('vocabulary-agent');
    // On unfixed code: FAILS — "llama3.3-70b" is absent
    // On fixed code:   PASSES — correct model is present
    expect(src).toContain('llama3.3-70b');
  });
});

describe('Category C — exerciseAgent uses lightweight model "llama-3.1-8b-instant" (too weak)', () => {
  /**
   * BUG: Requirement 1.6 — exercise-agent should use a capable 70B model
   * for high-quality distractors and nuanced matching pairs.
   *
   * FIX expectation: model should be 'llama-3.3-70b-versatile'.
   */
  it('exercise-agent/index.ts should NOT use "llama-3.1-8b-instant" as model', () => {
    const src = readAgentSource('exercise-agent');
    // On unfixed code: FAILS — "llama-3.1-8b-instant" is the assigned model
    // On fixed code:   PASSES — replaced with "llama-3.3-70b-versatile"
    //
    // Check that the model property line does NOT assign llama-3.1-8b-instant
    const modelLine = src.split('\n').find(l => l.trim().startsWith('model:'));
    expect(modelLine).toBeDefined();
    expect(modelLine).not.toContain('llama-3.1-8b-instant');
  });

  it('exercise-agent/index.ts should use "llama-3.3-70b-versatile" as model', () => {
    const src = readAgentSource('exercise-agent');
    const modelLine = src.split('\n').find(l => l.trim().startsWith('model:'));
    // On unfixed code: FAILS — llama-3.3-70b-versatile is absent
    // On fixed code:   PASSES
    expect(modelLine).toContain('llama-3.3-70b-versatile');
  });
});

describe('Category C — definitionAgent maxTokens is 200 (below 500 threshold)', () => {
  /**
   * BUG: Requirement 1.11 — definition-agent uses maxTokens: 200, truncating
   * multi-sense definitions.
   *
   * FIX expectation: maxTokens should be >= 500.
   */
  it('definition-agent/index.ts should NOT have maxTokens set to 200', () => {
    const src = readAgentSource('definition-agent');
    // On unfixed code: FAILS — maxTokens: 200 is present
    // On fixed code:   PASSES — maxTokens: 500 or higher
    expect(src).not.toMatch(/maxTokens\s*:\s*200\b/);
  });

  it('definition-agent/index.ts should have maxTokens >= 500', () => {
    const src = readAgentSource('definition-agent');
    // Extract the maxTokens value from the source
    const match = src.match(/maxTokens\s*:\s*(\d+)/);
    expect(match).not.toBeNull();
    const maxTokens = parseInt(match![1], 10);
    // On unfixed code: FAILS — maxTokens is 200
    // On fixed code:   PASSES — maxTokens is 500+
    expect(maxTokens).toBeGreaterThanOrEqual(500);
  });
});

describe('Category C — similarWordsAgent maxTokens is 1200 (below 2000 threshold)', () => {
  /**
   * BUG: Requirement 1.9 — similar-words-agent uses maxTokens: 1200, too low
   * to return complete synonyms and interchangeable_words arrays.
   *
   * FIX expectation: maxTokens should be >= 2000.
   */
  it('similar-words-agent/index.ts should NOT have maxTokens set to 1200', () => {
    const src = readAgentSource('similar-words-agent');
    // On unfixed code: FAILS — maxTokens: 1200 is present
    // On fixed code:   PASSES — maxTokens: 2000 or higher
    expect(src).not.toMatch(/maxTokens\s*:\s*1200\b/);
  });

  it('similar-words-agent/index.ts should have maxTokens >= 2000', () => {
    const src = readAgentSource('similar-words-agent');
    const match = src.match(/maxTokens\s*:\s*(\d+)/);
    expect(match).not.toBeNull();
    const maxTokens = parseInt(match![1], 10);
    // On unfixed code: FAILS — maxTokens is 1200
    // On fixed code:   PASSES — maxTokens is 2000+
    expect(maxTokens).toBeGreaterThanOrEqual(2000);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Category D — Infrastructure hazards
// ────────────────────────────────────────────────────────────────────────────
describe('Category D — getCerebrasModel() does not guard against missing CEREBRAS_API_KEY', () => {
  /**
   * BUG: Requirement 1.12 — getCerebrasModel() constructs a Cerebras client
   * with apiKey: '' when the env var is absent, deferring the failure until
   * the first API call instead of throwing immediately.
   *
   * FIX expectation: add an early guard that throws when CEREBRAS_API_KEY is falsy.
   */
  it('config.ts getCerebrasModel should contain an early API key guard', () => {
    const src = readConfigSource();
    // On unfixed code: FAILS — no key guard present
    // On fixed code:   PASSES — guard like `if (!process.env.CEREBRAS_API_KEY) throw ...`
    //
    // Check for the pattern: throw + CEREBRAS_API_KEY in proximity
    const hasCerebrasKeyGuard = /throw\s+new\s+Error\s*\(.*CEREBRAS_API_KEY/s.test(src) ||
                                 /if\s*\(.*CEREBRAS_API_KEY.*\)\s*\{?\s*\n?\s*throw/s.test(src);
    expect(hasCerebrasKeyGuard).toBe(true);
  });
});

describe('Category D — cerebrasModelCache has no size limit (unbounded growth)', () => {
  /**
   * BUG: Requirement 1.15 — cerebrasModelCache is a plain Record<string, any>
   * with no eviction. In long-running processes this causes unbounded memory growth.
   *
   * FIX expectation: replace with a bounded cache (max 20 entries, evict oldest).
   */
  it('config.ts should NOT use a plain Record<string, any> for cerebrasModelCache', () => {
    const src = readConfigSource();
    // On unfixed code: FAILS — "Record<string, any>" is the cache type
    // On fixed code:   PASSES — replaced with a bounded cache class/structure
    expect(src).not.toContain('const cerebrasModelCache: Record<string, any> = {}');
  });

  it('config.ts should implement a bounded cache with a maximum entry limit', () => {
    const src = readConfigSource();
    // On unfixed code: FAILS — no max size / eviction logic present
    // On fixed code:   PASSES — a constant like MAX_CACHE_SIZE or 20 is referenced
    //
    // Accept any of: a BoundedCache class, a constant referencing 20,
    // or explicit size-check logic.
    const hasBoundedCacheSignal =
      /BoundedCache/i.test(src) ||
      /MAX_CACHE_SIZE/i.test(src) ||
      /maxSize/i.test(src) ||
      /\.size\s*>=?\s*\d+/.test(src) ||
      /Object\.keys.*\.length\s*>=?\s*\d+/.test(src);
    expect(hasBoundedCacheSignal).toBe(true);
  });
});
