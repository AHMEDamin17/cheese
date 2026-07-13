/**
 * Preservation Property Tests
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10,
 *              3.11, 3.12, 3.13, 3.14, 3.15**
 *
 * These tests capture CURRENT CORRECT behavior observed on unfixed code.
 * They MUST PASS on the current (unfixed) code AND continue to PASS after fixes
 * are applied, acting as regression guards.
 *
 * Strategy: source-code inspection via fs.readFileSync (same approach as
 * bugConditionExploration.test.ts). No real API calls are made.
 *
 * Tests cover:
 *   1. Top-level output field names in each agent's prompt Response Format
 *   2. Temperature values in each agent's index.ts
 *   3. Matching exercise shuffle instructions in exercise-agent/prompt.md
 *   4. Option-label format (A/B/C/D) and correctAnswer-as-label in quiz-agent/prompt.md
 *   5. configureOpenAIAgents() behavioral invariants in config.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// ─── Helpers ────────────────────────────────────────────────────────────────

function agentsDir(...parts: string[]): string {
  return path.resolve(__dirname, '..', 'agents', ...parts);
}

function readAgentSource(agentDir: string, filename = 'index.ts'): string {
  return fs.readFileSync(agentsDir(agentDir, filename), 'utf-8');
}

function readPrompt(agentDir: string): string {
  return readAgentSource(agentDir, 'prompt.md');
}

function readConfigSource(): string {
  return fs.readFileSync(agentsDir('config.ts'), 'utf-8');
}

// ─── 1. Top-level output field names per agent ──────────────────────────────

describe('Preservation 1 — Top-level output field names in agent prompts', () => {
  /**
   * Requirement 3.1 — definitionAgent prompt Response Format contains "definition"
   */
  it('definition-agent prompt contains "definition" field in Response Format (Req 3.1)', () => {
    const prompt = readPrompt('definition-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"definition"');
  });

  /**
   * Requirement 3.2 — vocabularyAgent prompt Response Format contains "words"
   */
  it('vocabulary-agent prompt contains "words" field in Response Format (Req 3.2)', () => {
    const prompt = readPrompt('vocabulary-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"words"');
  });

  /**
   * Requirement 3.3 — exerciseAgent prompt Response Format contains "exercises"
   */
  it('exercise-agent prompt contains "exercises" field in Response Format (Req 3.3)', () => {
    const prompt = readPrompt('exercise-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"exercises"');
  });

  /**
   * Requirement 3.4 — quizAgent prompt body contains "questions" (may be in body, not
   * a dedicated Response Format section on unfixed code)
   */
  it('quiz-agent prompt contains "questions" (Req 3.4)', () => {
    const prompt = readPrompt('quiz-agent');
    // On unfixed code there is no ## Response Format section in quiz-agent/prompt.md,
    // but the prompt body describes the questions structure via field names in the text.
    expect(prompt).toContain('questions');
  });

  /**
   * Requirement 3.5 — validationAgent prompt Response Format contains "isValid"
   */
  it('validation-agent prompt contains "isValid" field in Response Format (Req 3.5)', () => {
    const prompt = readPrompt('validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"isValid"');
  });

  /**
   * Requirement 3.6 — examplesAgent prompt Response Format contains "examples"
   */
  it('examples-agent prompt contains "examples" field in Response Format (Req 3.6)', () => {
    const prompt = readPrompt('examples-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"examples"');
  });

  /**
   * Requirement 3.7 — similarWordsAgent prompt Response Format contains both
   * "synonyms" and "interchangeable_words"
   */
  it('similar-words-agent prompt contains "synonyms" field in Response Format (Req 3.7)', () => {
    const prompt = readPrompt('similar-words-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"synonyms"');
  });

  it('similar-words-agent prompt contains "interchangeable_words" field in Response Format (Req 3.7)', () => {
    const prompt = readPrompt('similar-words-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"interchangeable_words"');
  });

  /**
   * Requirement 3.9 — languageValidationAgent prompt Response Format contains
   * all five required top-level fields
   */
  it('language-validation-agent prompt contains "isValid" field (Req 3.9)', () => {
    const prompt = readPrompt('language-validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"isValid"');
  });

  it('language-validation-agent prompt contains "languageCode" field (Req 3.9)', () => {
    const prompt = readPrompt('language-validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"languageCode"');
  });

  it('language-validation-agent prompt contains "standardizedName" field (Req 3.9)', () => {
    const prompt = readPrompt('language-validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"standardizedName"');
  });

  it('language-validation-agent prompt contains "parameters" field (Req 3.9)', () => {
    const prompt = readPrompt('language-validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"parameters"');
  });

  it('language-validation-agent prompt contains "explanation" field (Req 3.9)', () => {
    const prompt = readPrompt('language-validation-agent');
    const idx = prompt.indexOf('## Response Format');
    const responseSection = idx >= 0 ? prompt.slice(idx) : prompt;
    expect(responseSection).toContain('"explanation"');
  });
});

// ─── 2. Temperature values per agent ────────────────────────────────────────

describe('Preservation 2 — Temperature values preserved per agent (Req 3.13)', () => {
  /**
   * Helper: extract the temperature value from an agent's index.ts source.
   * Matches patterns like `temperature: 0.5` inside modelSettings.
   */
  function extractTemperature(agentDir: string): number {
    const src = readAgentSource(agentDir);
    const match = src.match(/temperature\s*:\s*([\d.]+)/);
    if (!match) throw new Error(`No temperature found in ${agentDir}/index.ts`);
    return parseFloat(match[1]);
  }

  it('definition-agent temperature is 0.5 (Req 3.13)', () => {
    expect(extractTemperature('definition-agent')).toBeCloseTo(0.5);
  });

  it('vocabulary-agent temperature is 0.8 (Req 3.13)', () => {
    expect(extractTemperature('vocabulary-agent')).toBeCloseTo(0.8);
  });

  it('exercise-agent temperature is 0.7 (Req 3.13)', () => {
    expect(extractTemperature('exercise-agent')).toBeCloseTo(0.7);
  });

  it('quiz-agent temperature is 0.7 (Req 3.13)', () => {
    expect(extractTemperature('quiz-agent')).toBeCloseTo(0.7);
  });

  it('similar-words-agent temperature is 0.7 (Req 3.13)', () => {
    expect(extractTemperature('similar-words-agent')).toBeCloseTo(0.7);
  });

  it('reading-agent temperature is 0.8 (Req 3.13)', () => {
    expect(extractTemperature('reading-agent')).toBeCloseTo(0.8);
  });

  it('validation-agent temperature is 0.3 (Req 3.13)', () => {
    expect(extractTemperature('validation-agent')).toBeCloseTo(0.3);
  });

  it('examples-agent temperature is 0.7 (Req 3.13)', () => {
    expect(extractTemperature('examples-agent')).toBeCloseTo(0.7);
  });

  it('language-validation-agent temperature is 0.2 (Req 3.13)', () => {
    expect(extractTemperature('language-validation-agent')).toBeCloseTo(0.2);
  });
});

// ─── 3. Matching exercise shuffle invariant ──────────────────────────────────

describe('Preservation 3 — Matching exercise shuffle instructions (Req 3.14)', () => {
  /**
   * Requirement 3.14 — exercise-agent prompt must contain shuffle instructions
   * for matching type exercises. These instructions direct the model to randomize
   * the pairs array so words and definitions don't appear in matching order.
   */
  it('exercise-agent prompt contains shuffle instruction for matching pairs (Req 3.14)', () => {
    const prompt = readPrompt('exercise-agent');
    // Accept any shuffle-related language: Shuffle, shuffle, randomly, random
    const hasShuffleInstruction = /[Ss]huffle|randomly|[Rr]andom/i.test(prompt);
    expect(hasShuffleInstruction).toBe(true);
  });

  it('exercise-agent prompt shuffle instruction is in the matching type context (Req 3.14)', () => {
    const prompt = readPrompt('exercise-agent');
    // The shuffle instruction should appear near "matching" or "pairs"
    const matchingSection = prompt.match(/matching[\s\S]{0,500}/i)?.[0] ?? '';
    const hasShuffleNearMatching = /[Ss]huffle|randomly/i.test(matchingSection);
    expect(hasShuffleNearMatching).toBe(true);
  });

  it('quiz-agent prompt contains shuffle instruction for matching pairs (Req 3.14)', () => {
    const prompt = readPrompt('quiz-agent');
    const hasShuffleInstruction = /[Ss]huffle|randomly/i.test(prompt);
    expect(hasShuffleInstruction).toBe(true);
  });
});

// ─── 4. Option-label format (A/B/C/D) and correctAnswer-as-label ─────────────

describe('Preservation 4 — Option label format A/B/C/D in quiz-agent prompt (Req 3.15)', () => {
  let quizPrompt: string;

  beforeAll(() => {
    quizPrompt = readPrompt('quiz-agent');
  });

  /**
   * Requirement 3.15 — The quiz-agent prompt must describe A, B, C, D as option
   * labels for multiple_choice, true_false, and sentence_completion question types.
   */
  it('quiz-agent prompt contains "A" as an option label (Req 3.15)', () => {
    expect(quizPrompt).toContain('"A"');
  });

  it('quiz-agent prompt contains "B" as an option label (Req 3.15)', () => {
    expect(quizPrompt).toContain('"B"');
  });

  it('quiz-agent prompt contains "C" as an option label (Req 3.15)', () => {
    expect(quizPrompt).toContain('"C"');
  });

  it('quiz-agent prompt contains "D" as an option label (Req 3.15)', () => {
    expect(quizPrompt).toContain('"D"');
  });

  it('quiz-agent prompt describes correctAnswer as a label string (A/B/C/D) (Req 3.15)', () => {
    // The prompt should indicate correctAnswer is set to a label like "A", "B", "C", or "D"
    // Look for the pattern: correctAnswer: "A", "B", "C", or "D" (the label)
    const hasLabelDescription =
      /correctAnswer.*["']A["'].*["']B["'].*["']C["'].*["']D["']/s.test(quizPrompt) ||
      /correctAnswer.*label/i.test(quizPrompt) ||
      /Set correctAnswer: "A", "B", "C", or "D"/i.test(quizPrompt);
    expect(hasLabelDescription).toBe(true);
  });

  it('exercise-agent prompt contains A/B/C/D labels for multiple_choice (Req 3.15)', () => {
    const prompt = readPrompt('exercise-agent');
    expect(prompt).toContain('"A"');
    expect(prompt).toContain('"B"');
    expect(prompt).toContain('"C"');
    expect(prompt).toContain('"D"');
  });

  it('exercise-agent prompt describes correctAnswer as a label string (Req 3.15)', () => {
    const prompt = readPrompt('exercise-agent');
    const hasLabelDescription =
      /correctAnswer.*["']A["'].*["']B["'].*["']C["'].*["']D["']/s.test(prompt) ||
      /correctAnswer.*label/i.test(prompt) ||
      /Set correctAnswer: "A", "B", "C", or "D"/i.test(prompt);
    expect(hasLabelDescription).toBe(true);
  });
});

// ─── 5. configureOpenAIAgents() behavioral invariants ───────────────────────

describe('Preservation 5 — configureOpenAIAgents() behavioral invariants (Req 3.12)', () => {
  let configSrc: string;

  beforeAll(() => {
    configSrc = readConfigSource();
  });

  /**
   * Requirement 3.12 — configureOpenAIAgents() must:
   *   (a) call setTracingDisabled(true)
   *   (b) call setDefaultOpenAIClient
   *   (c) patch OpenAIProvider.prototype.getModel
   *   (d) disable tracing BEFORE registering the client (ordering constraint)
   */
  it('config.ts calls setTracingDisabled(true) (Req 3.12)', () => {
    expect(configSrc).toContain('setTracingDisabled(true)');
  });

  it('config.ts calls setDefaultOpenAIClient (Req 3.12)', () => {
    expect(configSrc).toContain('setDefaultOpenAIClient');
  });

  it('config.ts patches OpenAIProvider.prototype.getModel (Req 3.12)', () => {
    expect(configSrc).toContain('OpenAIProvider.prototype.getModel');
  });

  it('setTracingDisabled(true) appears before setDefaultOpenAIClient in config.ts (Req 3.12)', () => {
    const tracingIdx = configSrc.indexOf('setTracingDisabled(true)');
    const clientIdx = configSrc.indexOf('setDefaultOpenAIClient');
    // Both must be present
    expect(tracingIdx).toBeGreaterThanOrEqual(0);
    expect(clientIdx).toBeGreaterThanOrEqual(0);
    // Tracing disable must come first
    expect(tracingIdx).toBeLessThan(clientIdx);
  });

  it('configureOpenAIAgents is an exported async function (Req 3.12)', () => {
    // Confirm the function signature is preserved
    expect(configSrc).toMatch(/export\s+async\s+function\s+configureOpenAIAgents/);
  });
});
