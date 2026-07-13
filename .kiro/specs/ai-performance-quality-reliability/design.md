# AI Performance, Quality & Reliability Bugfix Design

## Overview

The WordPecker backend hosts twelve AI agents that generate vocabulary definitions, exercises, quizzes, reading passages, examples, similar-words, validation responses, and image analysis results. A cluster of four interrelated defect categories has been identified:

1. **Schema enforcement is silently disabled** — `outputType` is commented out in every agent constructor, so malformed JSON propagates unchecked to callers.
2. **Prompt response-format schemas diverge from Zod schemas** — exercise/quiz, reading, examples, and validation agents each have at least one field name or structural mismatch between the prompt's declared JSON example and the actual Zod schema used for parsing.
3. **Model capacity is mismatched to task complexity** — complex generation agents (exercise, quiz, reading, similar-words) use the 8B model; the vocabulary-agent references a non-existent Cerebras model; token ceilings are too low for definition, examples, language-validation, validation, reading, and similar-words agents.
4. **Infrastructure reliability hazards** — `getCerebrasModel()` silently accepts a missing API key, uses synchronous `require()` in an async-first codebase, constructs Cerebras model instances at module-load time (before `configureOpenAIAgents()` runs), has an unbounded cache, and the GROQ_MODEL_MAP applies a single flat tier for all agents. Additionally, no retry logic exists for transient failures, and vision agents have no fallback.

The fix strategy resolves each defect category in its minimal scope: align all prompt schemas to their Zod counterparts, re-enable `outputType` on all agents, assign model tiers by complexity, correct the vocabulary-agent model name, raise token limits, harden `getCerebrasModel()`, add two-tier model routing, add exponential-backoff retry, and add a fallback path for vision agents.

---

## Glossary

- **Bug_Condition (C)**: The set of conditions, across all four categories, that produce incorrect or unreliable agent behavior.
- **Property (P)**: The desired observable behavior — structured, schema-valid output returned from the correct model tier with adequate token budget, with retries on transient failures.
- **Preservation**: All existing agent interface contracts (field names on outputs, temperature values, shuffle behavior, option-label format) that callers depend on and must remain unchanged.
- **outputType**: The `@openai/agents` `Agent` constructor field that wires a Zod schema to the agent's structured-output validation pipeline.
- **GROQ_MODEL_MAP**: The `Record<string, string>` in `config.ts` that maps canonical model names to actual Groq model identifiers at routing time.
- **getCerebrasModel()**: The factory function in `config.ts` that constructs and caches `OpenAIChatCompletionsModel` instances backed by the Cerebras API.
- **configureOpenAIAgents()**: The async startup function that disables tracing, registers the default Groq client, and patches `OpenAIProvider.prototype.getModel`.
- **Lightweight tier**: `llama-3.1-8b-instant` — appropriate for simple classification/validation tasks (definition, validation, language-validation).
- **Capable tier**: `llama-3.3-70b-versatile` — appropriate for complex generation tasks (exercise, quiz, reading, similar-words).
- **LRU-style cache**: A bounded map that evicts the oldest entry when the maximum size is reached.

---

## Bug Details

### Bug Condition

The defect cluster manifests across four orthogonal sub-conditions. All four must be resolved; each is independently detectable and testable.

**Formal Specification:**

```
FUNCTION isBugCondition(component, input)
  INPUT:  component — one of the twelve agent modules or config.ts
          input     — runtime call or initialization event
  OUTPUT: boolean

  // Category A: Schema enforcement disabled
  IF component.outputType IS commented_out
    RETURN true

  // Category B: Prompt schema diverges from Zod schema
  IF component IS exercise-agent OR quiz-agent
    AND prompt.responseFormat DOES NOT include { hint, feedback, optionLabels, pairs, difficulty }
    RETURN true
  IF component IS reading-agent
    AND prompt.responseFormat uses { passage, translation, wordCount, difficulty }
    INSTEAD OF { text, highlighted_words, word_count, difficulty_level, theme }
    RETURN true
  IF component IS examples-agent
    AND prompt.responseFormat uses field name "explanation"
    INSTEAD OF "context_note"
    RETURN true
  IF component IS validation-agent
    AND prompt.responseFormat schema DOES NOT match prompt body AND Zod schema
    RETURN true

  // Category C: Wrong model or token budget
  IF component IS vocabulary-agent AND model IS "zai-glm-4.7"
    RETURN true
  IF component IS exercise-agent OR quiz-agent OR reading-agent OR similar-words-agent
    AND model IS "llama-3.1-8b-instant"
    RETURN true
  IF component IS definition-agent AND maxTokens < 500
    RETURN true
  IF component IS similar-words-agent AND maxTokens < 2000
    RETURN true
  IF component IS reading-agent AND maxTokens < 2500
    RETURN true
  IF component IS examples-agent AND maxTokens < 1500
    RETURN true
  IF component IS language-validation-agent AND maxTokens < 800
    RETURN true
  IF component IS validation-agent AND maxTokens < 400
    RETURN true

  // Category D: Infrastructure hazards
  IF component IS getCerebrasModel
    AND (CEREBRAS_API_KEY IS empty OR missing)
    AND no error is thrown at construction time
    RETURN true
  IF component IS getCerebrasModel
    AND uses synchronous require() instead of async import()
    RETURN true
  IF component IS vocabularyAgent OR imageAnalysisAgent OR contextualImageAgent
    AND constructed at module-load time BEFORE configureOpenAIAgents() completes
    RETURN true
  IF component IS cerebrasModelCache AND has no size bound
    RETURN true
  IF component IS GROQ_MODEL_MAP AND applies single flat tier for all agents
    RETURN true
  IF component IS imageAnalysisAgent OR contextualImageAgent
    AND call fails AND no retry or fallback model exists
    RETURN true
  IF ANY agent call fails with transient error AND no retry logic exists
    RETURN true

  RETURN false
END FUNCTION
```

### Examples

- **Category A**: `definitionAgent` receives `{"definition": 42}` (numeric instead of string). With `outputType` commented out, the integer propagates to the caller. With `outputType: DefinitionResult`, the Zod parse fails fast and the caller receives a typed error.
- **Category B**: `readingAgent` returns `{"title": "Autumn", "passage": "...", "wordCount": 180, "difficulty": "intermediate"}`. The Zod schema expects `text`, `highlighted_words`, `word_count`, `difficulty_level`, `theme` — all are undefined, silently producing an empty-looking object downstream.
- **Category B**: `examplesAgent` returns `{"examples": [{"sentence": "...", "translation": "...", "explanation": "..."}]}`. Callers reading `.context_note` get `undefined` because the prompt told the model to use the key `explanation`.
- **Category C**: `vocabularyAgent` is called → Cerebras API rejects `zai-glm-4.7` with a 404 / model-not-found error. Fix: replace with `llama3.3-70b`.
- **Category D**: Server starts with `CEREBRAS_API_KEY` unset → `getCerebrasModel()` creates a client with `apiKey: ""` → first Cerebras API call returns a 401, discovered at runtime far from the original initialization site.

---

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**

- All agent output _shapes_ (top-level field names callers already read) must remain intact: `definition`, `words`, `exercises`, `questions`, `isValid`, `examples`, `synonyms`/`interchangeable_words`, reading passage content, `isValid`/`languageCode`/`standardizedName`/`parameters`/`explanation` for language-validation.
- Temperature values already calibrated per agent (`0.2` for language-validation, `0.3` for validation, `0.5` for definition, `0.7–0.8` for creative agents) must remain unchanged.
- Exercise-agent and quiz-agent must continue to shuffle `pairs` arrays for `matching` questions.
- Quiz-agent must continue to use label strings (`"A"`, `"B"`, `"C"`, `"D"`) as `correctAnswer` values for `multiple_choice`, `true_false`, and `sentence_completion` — not the option text itself.
- `configureOpenAIAgents()` must continue to disable tracing, register the default Groq client, and patch `OpenAIProvider.prototype.getModel` as the first step of application startup.
- Vision agents (`imageAnalysisAgent`, `contextualImageAgent`) must continue to use the Cerebras-backed model as the primary path.

**Scope:**

Inputs that do NOT fall into any of the four bug-condition sub-categories are completely unaffected. This includes: correct JSON responses that already match schemas, agents whose models and token budgets are already adequate, and all application logic outside `backend/src/agents/`.

---

## Hypothesized Root Cause

Based on inspection of every agent file and `config.ts`:

1. **`outputType` commented out globally**: The comment `// outputType: XxxResult` appears in every agent constructor. The likely cause is that an earlier integration attempt with the Groq backend returned errors when structured-output mode was active (possibly because the Groq `@openai/agents` adapter did not support it at the time), leading to a global disable rather than a targeted fix.

2. **Prompt schema drift**: The prompt `.md` files were written before the Zod schemas were finalized (or vice versa). Because the schemas are not mechanically generated from one another, they fell out of sync during iteration. Key mismatches:
   - `reading-agent/prompt.md` uses `passage`, `translation`, `wordCount`, `difficulty` vs. Zod's `text`, `highlighted_words`, `word_count`, `difficulty_level`, `theme`.
   - `examples-agent/prompt.md` uses `explanation` vs. Zod's `context_note`.
   - `exercise-agent/prompt.md` and `quiz-agent/prompt.md` response format snippets omit `hint`, `feedback`, `optionLabels`, `pairs`, `difficulty` even though those fields are detailed earlier in the same prompt body and are present in the Zod schema.
   - `validation-agent/schemas.ts` only defines `isValid` and `explanation`, omitting `correction` despite the prompt body instructing the model to return it.

3. **`zai-glm-4.7` on Cerebras**: This model name does not appear in the Cerebras model catalogue. It was likely a speculative or copy-paste error. The correct Cerebras model for high-quality generation is `llama3.3-70b`.

4. **Flat model routing / insufficient token budgets**: The `GROQ_MODEL_MAP` maps all GPT model aliases uniformly to `llama-3.1-8b-instant`. There was no tiering concept when the config was first written. Token budgets were set conservatively and not revisited as prompt complexity grew.

5. **`getCerebrasModel()` synchronous require + pre-startup construction**: Agent modules are imported at the top level of `index.ts`, which means their constructors run at `import` time. `configureOpenAIAgents()` is async and runs later during server startup. This creates a window where Cerebras model instances are constructed before the Groq default client is registered. The synchronous `require()` bypasses the dynamic import chain used everywhere else, creating a module-resolution inconsistency. No API key validation was added because the empty string produces a syntactically valid `OpenAI` client.

6. **Unbounded cache**: `cerebrasModelCache` is a plain `Record<string, any>`. In a long-running process with many unique model name strings, this grows without bound. No eviction policy was implemented because the initial use case assumed a small fixed set of model names.

7. **No retry / no vision fallback**: Retry logic was not added during initial development. Vision agents route to `gemma-4-31b` on Cerebras with no error recovery, which is fragile given Cerebras rate limits and model availability.

---

## Correctness Properties

Property 1: Bug Condition — Schema-Valid Structured Output

_For any_ agent call where the model returns a response, the fixed agent SHALL validate that response against its Zod schema via `outputType` and SHALL reject or surface a typed error for any response that does not conform to the schema, ensuring no malformed JSON propagates to callers.

**Validates: Requirements 2.1**

Property 2: Bug Condition — Prompt-Schema Alignment

_For any_ agent call to exercise-agent, quiz-agent, reading-agent, examples-agent, or validation-agent, the fixed prompt's `## Response Format` JSON example SHALL declare the exact field names and structure that the corresponding Zod schema expects, so the model produces objects that pass schema validation without manual key remapping.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5**

Property 3: Bug Condition — Correct Model and Token Budget

_For any_ agent invocation, the fixed system SHALL use a model and `maxTokens` value appropriate for the agent's task complexity: capable-tier model for exercise/quiz/reading/similar-words agents, a valid Cerebras model for vocabulary-agent, and raised token limits (≥ 500 for definition, ≥ 2000 for similar-words, ≥ 2500 for reading, ≥ 1500 for examples, ≥ 800 for language-validation, ≥ 400 for validation).

**Validates: Requirements 2.6, 2.7, 2.8, 2.9, 2.10, 2.11**

Property 4: Bug Condition — Infrastructure Reliability

_For any_ call to `getCerebrasModel()` where `CEREBRAS_API_KEY` is absent or empty, the fixed function SHALL throw a descriptive error at construction time. _For any_ transient agent failure (network error, 429, 5xx), the fixed infrastructure SHALL retry with exponential backoff up to three attempts before propagating the error. _For any_ vision agent failure, the fixed code SHALL log a structured message and attempt at least one retry.

**Validates: Requirements 2.12, 2.13, 2.14, 2.15, 2.16, 2.17, 2.18**

Property 5: Preservation — Existing Agent Output Contracts

_For any_ input where none of the four bug sub-conditions apply (correct schemas, correct models, no API key issue, no transient failure), the fixed agents SHALL produce the same observable output shapes as the original agents — same top-level field names, same temperature, same shuffle behavior, same option-label format — preserving all existing caller contracts.

**Validates: Requirements 3.1 through 3.15**

---

## Fix Implementation

### Changes Required

Assuming the root cause analysis is correct, the following targeted changes are needed:

---

**File**: `backend/src/agents/config.ts`

**Function**: `getCerebrasModel()` and `GROQ_MODEL_MAP`

**Specific Changes**:

1. **API key guard in `getCerebrasModel()`**: Add an early check — if `process.env.CEREBRAS_API_KEY` is falsy, throw `new Error("CEREBRAS_API_KEY is not set")` before constructing the OpenAI client.

2. **Async module loading**: Replace the synchronous `require('openai')` and `require('@openai/agents-openai')` calls inside `getCerebrasModel()` with a cached async approach (lazy async initializer pattern). Since agents are constructed at module-load time today, the preferred path is to convert `getCerebrasModel()` into a factory that is called lazily — after `configureOpenAIAgents()` has been awaited — so the synchronous require remains valid until agents are refactored to lazy initialization. Add a clear TODO comment documenting the deferred async migration.

3. **Size-bounded LRU cache**: Replace `const cerebrasModelCache: Record<string, any> = {}` with a simple bounded Map implementation (max 20 entries, evict oldest key on overflow). Implement as `BoundedCache` class or a standalone helper.

4. **Two-tier `GROQ_MODEL_MAP`**: Add entries for the capable tier:
   ```
   'llama-3.3-70b-versatile': 'llama-3.3-70b-versatile'  // passthrough — capable tier
   ```
   Document that lightweight-tier agents use `'llama-3.1-8b-instant'` and capable-tier agents declare `'llama-3.3-70b-versatile'` directly in their constructors.

5. **Retry wrapper**: Add an exported async `withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T>` function that retries on `Error` instances whose message includes network-error keywords or HTTP status 429/5xx, using exponential backoff (`100ms * 2^attempt` with jitter). Non-retryable errors (4xx except 429) are rethrown immediately.

---

**File**: `backend/src/agents/definition-agent/index.ts`

**Specific Changes**:
1. Uncomment `outputType: DefinitionResult`.
2. Raise `maxTokens` from `200` to `500`.
*(Model stays `llama-3.1-8b-instant` — definition is a lightweight task.)*

---

**File**: `backend/src/agents/vocabulary-agent/index.ts`

**Specific Changes**:
1. Change model from `getCerebrasModel('zai-glm-4.7')` to `getCerebrasModel('llama3.3-70b')`.
2. Uncomment `outputType: VocabularyResult`.
*(maxTokens 3000 is already adequate.)*

---

**File**: `backend/src/agents/exercise-agent/index.ts`

**Specific Changes**:
1. Change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`.
2. Uncomment `outputType: ExerciseResult`.
*(maxTokens 2000 is adequate; temperature 0.7 is preserved.)*

---

**File**: `backend/src/agents/exercise-agent/prompt.md`

**Specific Changes**:
1. Update the `## Response Format` JSON example to include all Zod-required fields:
```json
{"exercises": [{"word": "string", "type": "multiple_choice", "question": "string", "options": ["string"], "optionLabels": ["string"], "correctAnswer": "string", "explanation": "string", "difficulty": "easy", "hint": "string", "feedback": "string", "pairs": null}]}
```

---

**File**: `backend/src/agents/quiz-agent/index.ts`

**Specific Changes**:
1. Change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`.
2. Uncomment `outputType: QuizResult`.
*(maxTokens 2000 adequate; temperature 0.7 preserved.)*

---

**File**: `backend/src/agents/quiz-agent/prompt.md`

**Specific Changes**:
1. Add a `## Response Format` section at the end of the prompt with the full Zod-aligned schema:
```json
{"questions": [{"word": "string", "type": "multiple_choice", "question": "string", "options": ["string"], "optionLabels": ["string"], "correctAnswer": "string", "difficulty": "easy", "hint": "string", "feedback": "string", "pairs": null}]}
```

---

**File**: `backend/src/agents/validation-agent/index.ts`

**Specific Changes**:
1. Raise `maxTokens` from `300` to `400`.
2. Uncomment `outputType: ValidationResult`.
*(Model stays `llama-3.1-8b-instant`; temperature 0.3 preserved.)*

---

**File**: `backend/src/agents/validation-agent/schemas.ts`

**Specific Changes**:
1. Add `correction: z.string().nullable()` field to `ValidationResult` to align with what the prompt body instructs the model to return. This resolves the inconsistency where the prompt body references `correction` but the Zod schema omits it.

---

**File**: `backend/src/agents/examples-agent/index.ts`

**Specific Changes**:
1. Raise `maxTokens` from `800` to `1500`.
2. Uncomment `outputType: ExamplesResult`.
*(Model stays `llama-3.1-8b-instant`; temperature 0.7 preserved.)*

---

**File**: `backend/src/agents/examples-agent/prompt.md`

**Specific Changes**:
1. Update the `## Response Format` JSON schema to replace `"explanation"` with `"context_note"`:
```json
{"examples": [{"sentence": "string", "translation": "string", "context_note": "string"}]}
```

---

**File**: `backend/src/agents/similar-words-agent/index.ts`

**Specific Changes**:
1. Change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`.
2. Raise `maxTokens` from `1200` to `2000`.
3. Uncomment `outputType: SimilarWordsResult`.
*(Temperature 0.7 preserved.)*

---

**File**: `backend/src/agents/reading-agent/index.ts`

**Specific Changes**:
1. Change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`.
2. Raise `maxTokens` from `1500` to `2500`.
3. Uncomment `outputType: ReadingResult`.
*(Temperature 0.8 preserved.)*

---

**File**: `backend/src/agents/reading-agent/prompt.md`

**Specific Changes**:
1. Update the `## Response Format` JSON example to match the Zod schema exactly:
```json
{"title": "string", "text": "string", "highlighted_words": [{"word": "string", "definition": "string", "position": null}], "word_count": 123, "difficulty_level": "string", "theme": "string"}
```

---

**File**: `backend/src/agents/language-validation-agent/index.ts`

**Specific Changes**:
1. Raise `maxTokens` from `500` to `800`.
2. Uncomment `outputType: LanguageValidationResult`.
*(Model stays `llama-3.1-8b-instant`; temperature 0.2 preserved.)*

---

**Files**: `backend/src/agents/image-analysis-agent/index.ts`, `backend/src/agents/contextual-image-agent/index.ts`

**Specific Changes**:
1. Wrap the agent `run()` call sites (in the service layer or wherever these agents are invoked) with the `withRetry()` helper from `config.ts`, with `maxAttempts = 3`.
2. Add a `try/catch` around vision agent invocations that logs `{ agent, model, error }` and returns a typed fallback response (e.g., `null` or an empty result) rather than propagating the error to the HTTP response layer.

---

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate each bug sub-condition on unfixed code to confirm root cause; then verify the fix works correctly and preserves existing behavior across the full agent suite.

---

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate each of the four bug sub-categories BEFORE implementing the fix. Confirm or refute the root cause analysis.

**Test Plan**: Write unit tests that call each agent with a controlled mock model response, then assert schema validation catches mismatches, or construct known-bad agent configurations and assert the expected failure mode. Run these tests on the UNFIXED code to observe failures.

**Test Cases**:

1. **Schema bypass test** (Category A — will fail on unfixed code): Inject a mock model response with a deliberately wrong type for a required field (e.g., `definition: 42`). Assert that without `outputType`, the bad value reaches the caller. Then enable `outputType` and assert a Zod validation error is thrown instead.

2. **Prompt-schema field name test** (Category B — will fail on unfixed code): Mock the `readingAgent` to return `{"title":"T","passage":"P","translation":null,"wordCount":100,"difficulty":"easy"}`. Assert that the caller receives `undefined` for `.text`, `.highlighted_words`, `.word_count`, `.difficulty_level`, `.theme`.

3. **examples-agent context_note test** (Category B — will fail on unfixed code): Mock `examplesAgent` to return `{"examples":[{"sentence":"S","translation":"T","explanation":"E"}]}`. Assert caller receives `undefined` for `.context_note`.

4. **Cerebras invalid model test** (Category C — will fail/error on unfixed code): Attempt to construct a `getCerebrasModel('zai-glm-4.7')` backed agent and call it with a real or mock Cerebras client configured to reject unknown model names. Assert error is returned from the API.

5. **Missing API key test** (Category D — will fail on unfixed code): Temporarily unset `CEREBRAS_API_KEY`, call `getCerebrasModel('llama3.3-70b')`, assert no error is thrown at construction time. (On fixed code, this should throw immediately.)

6. **Cache unbounded growth test** (Category D — will fail on unfixed code): Call `getCerebrasModel()` with 25 distinct model name strings. Assert `Object.keys(cerebrasModelCache).length` equals 25 with no eviction. (On fixed code, assert length stays ≤ 20.)

**Expected Counterexamples**:
- Bad-typed JSON fields reach callers undetected when `outputType` is absent.
- `readingAgent` output has all undefined fields when prompt uses old key names.
- `examplesAgent` output has `context_note: undefined` when prompt uses `explanation`.
- Cerebras API returns error for `zai-glm-4.7`.
- `getCerebrasModel()` with missing API key silently succeeds construction.

---

### Fix Checking

**Goal**: Verify that for all inputs where each bug sub-condition holds, the fixed code produces the correct behavior.

**Pseudocode:**
```
FOR ALL agent WHERE agent.outputType WAS commented_out DO
  inject mock response with valid structure
  ASSERT response passes Zod parse without error

FOR ALL prompt WHERE prompt.responseFormat mismatched Zod schema DO
  inject mock response using NEW field names from updated prompt
  ASSERT Zod parse succeeds and all fields are defined

FOR vocabulary-agent DO
  ASSERT model = getCerebrasModel('llama3.3-70b')
  ASSERT no API error on model name

FOR exercise-agent, quiz-agent, reading-agent, similar-words-agent DO
  ASSERT model = 'llama-3.3-70b-versatile'

FOR definition-agent DO
  ASSERT maxTokens >= 500

FOR getCerebrasModel() DO
  unset CEREBRAS_API_KEY
  ASSERT throws Error("CEREBRAS_API_KEY is not set")

FOR cerebrasModelCache DO
  insert 25 entries
  ASSERT cache size <= 20

FOR withRetry() DO
  mock fn that fails twice then succeeds
  ASSERT result is returned on third attempt
  mock fn that fails with non-retryable 400 error
  ASSERT error thrown immediately without retry
END FOR
```

---

### Preservation Checking

**Goal**: Verify that for all inputs where no bug sub-condition applies, the fixed code produces the same results as the original code.

**Pseudocode:**
```
FOR ALL agent WHERE bug condition DOES NOT hold DO
  ASSERT fixed_agent(input) produces same top-level field names as original_agent(input)
  ASSERT fixed_agent temperature = original_agent temperature
  ASSERT fixed_agent.exercises[matching].pairs IS shuffled (not in definition order)
  ASSERT fixed_agent.questions[multiple_choice].correctAnswer IS a label ("A","B","C","D")
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many distinct vocabulary words and contexts automatically, covering edge cases manual tests miss.
- It provides strong guarantees that output shapes are preserved across the full input space.
- It catches regressions introduced by prompt edits (e.g., a prompt change that accidentally removes a previously-present field).

**Test Cases**:

1. **Output-shape preservation**: Property test generates random `(word, difficulty, context)` tuples and asserts the response always contains the correct top-level fields for each agent.
2. **Temperature preservation**: Unit tests assert each agent's `modelSettings.temperature` equals the original value after all changes are applied.
3. **Shuffle preservation (exercise/quiz matching)**: Property test generates matching exercises and asserts the `pairs` array order differs from the definition order across multiple runs.
4. **Option-label format preservation**: Property test generates quiz questions and asserts `correctAnswer` is always one of `["A","B","C","D"]` for `multiple_choice`, `true_false`, and `sentence_completion` types.
5. **configureOpenAIAgents() behavior**: Integration test asserts tracing is disabled, default client is Groq, and `getModel` patch is active after calling the function.

---

### Unit Tests

- Test `getCerebrasModel()` throws when API key is missing.
- Test `getCerebrasModel()` returns cached instance on second call with same model name.
- Test bounded cache evicts oldest entry when max size (20) is exceeded.
- Test `withRetry()` retries up to three times on transient errors and succeeds when fn eventually resolves.
- Test `withRetry()` does not retry on 400-class non-rate-limit errors.
- Test each updated prompt schema produces JSON that Zod parses without error.
- Test `validation-agent` Zod schema now includes `correction` field.

---

### Property-Based Tests

- Generate 50+ random `(word, baseLanguage, targetLanguage)` inputs for `definitionAgent` and assert response always contains a non-empty `definition` string.
- Generate random vocabulary lists for `exerciseAgent` and assert every exercise object contains `hint`, `feedback`, `difficulty`, and correct `optionLabels` structure.
- Generate random vocabulary lists for `quizAgent` and assert every question object satisfies the full `Question` Zod schema.
- Generate random word inputs for `similarWordsAgent` and assert both `synonyms` and `interchangeable_words` arrays are present and non-empty.
- Generate random agent calls (excluding vision) and assert they all pass their Zod schemas when `outputType` is enabled.

---

### Integration Tests

- End-to-end test: call `configureOpenAIAgents()` then invoke `vocabularyAgent` with a valid Cerebras key and assert a `words` array is returned.
- End-to-end test: call `exerciseAgent` with a 70B-backed mock and assert all Zod fields are present in the response.
- Vision fallback test: mock `imageAnalysisAgent` to fail on first attempt; assert `withRetry()` wrapper retries and ultimately returns a fallback response without propagating the error to the HTTP layer.
- Regression test: verify `configureOpenAIAgents()` still sets `setTracingDisabled(true)` and `setDefaultOpenAIClient(groqClient)` in the correct order.
