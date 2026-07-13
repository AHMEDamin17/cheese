# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - AI Agent Schema, Model, and Infrastructure Defects
  - **CRITICAL**: This test MUST FAIL on unfixed code — failure confirms the bugs exist
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior — it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate all four bug sub-conditions exist
  - **Scoped PBT Approach**: Scope each property to the concrete failing case(s) — specific agents, specific field names, specific configuration values
  - **Category A — Schema bypass**: Inject a mock model response with `definition: 42` (wrong type) into `definitionAgent` (which has `outputType` commented out). Assert the bad value reaches the caller without any Zod error. This counterexample proves schema enforcement is silently disabled.
  - **Category B — Prompt-schema field mismatch**: Mock `readingAgent` to return `{"title":"T","passage":"P","translation":null,"wordCount":100,"difficulty":"easy"}`. Assert the caller receives `undefined` for `.text`, `.highlighted_words`, `.word_count`, `.difficulty_level`, `.theme`. Mock `examplesAgent` to return `{"examples":[{"sentence":"S","translation":"T","explanation":"E"}]}` and assert `.context_note` is `undefined`.
  - **Category C — Wrong model/token budget**: Assert `vocabularyAgent.model` resolves to a Cerebras model named `zai-glm-4.7`. Assert `exerciseAgent.model` is `llama-3.1-8b-instant`. Assert `definitionAgent.modelSettings.maxTokens` is `200` (below threshold of `500`). Assert `similarWordsAgent.modelSettings.maxTokens` is `1200` (below threshold of `2000`).
  - **Category D — Infrastructure hazard**: Call `getCerebrasModel('llama3.3-70b')` with `CEREBRAS_API_KEY` unset and assert NO error is thrown at construction time. Call `getCerebrasModel()` with 25 distinct model name strings and assert `Object.keys(cerebrasModelCache).length === 25` (unbounded growth, no eviction).
  - Run all assertions on UNFIXED code
  - **EXPECTED OUTCOME**: All assertions FAIL (this is correct — they prove the bugs exist)
  - Document counterexamples found: e.g., `definition: 42` reaches caller; `readingAgent` output has all undefined fields; `vocabularyAgent` references non-existent model; `getCerebrasModel` silently creates broken client
  - Mark task complete when tests are written, run, and failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.15, 1.16_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Existing Agent Output Contracts and Behavioral Invariants
  - **IMPORTANT**: Follow observation-first methodology — observe actual behavior on UNFIXED code for non-buggy inputs first, then write tests that capture those observations
  - **Observe on unfixed code**:
    - `definitionAgent` called with valid word returns object with `definition` string key
    - `vocabularyAgent` returns object with `words` array containing `word`, `meaning`, `example`, `difficulty_level`, `context` fields
    - `exerciseAgent` returns object with `exercises` array
    - `quizAgent` returns object with `questions` array where `multiple_choice` has `correctAnswer` as label string `"A"`, `"B"`, `"C"`, or `"D"`
    - `validationAgent` returns object with `isValid` boolean
    - `examplesAgent` returns object with `examples` array
    - `similarWordsAgent` returns object with `synonyms` and `interchangeable_words` arrays
    - `readingAgent` returns object with passage content
    - `languageValidationAgent` returns object with `isValid`, `languageCode`, `standardizedName`, `parameters`, `explanation` fields
    - Agent temperature values: `definitionAgent` = `0.5`, `validationAgent` = `0.3`, `languageValidationAgent` = `0.2`, `exerciseAgent` = `0.7`, `quizAgent` = `0.7`, `similarWordsAgent` = `0.7`, `readingAgent` = `0.8`
    - `exerciseAgent` with matching type: `pairs` array is shuffled (not in definition order)
    - `quizAgent` `multiple_choice`/`true_false`/`sentence_completion`: `correctAnswer` is always one of `["A","B","C","D"]`
  - Write property-based tests that for any valid `(word, difficulty, context)` input, each agent always returns the expected top-level field names
  - Write unit tests asserting each agent's `modelSettings.temperature` equals the observed value
  - Write property test that generates `matching` exercises and asserts `pairs` order varies across multiple runs (shuffle is active)
  - Write property test that generates quiz questions and asserts `correctAnswer` is always a label string for label-based question types
  - Verify all tests PASS on UNFIXED code (these confirm baseline behavior to preserve)
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15_

- [ ] 3. Fix for AI agent schema enforcement, prompt-schema alignment, model capacity, and infrastructure reliability

  - [x] 3.1 Harden `getCerebrasModel()` and improve `config.ts` infrastructure
    - Add early API key guard: if `process.env.CEREBRAS_API_KEY` is falsy, throw `new Error("CEREBRAS_API_KEY is not set")` before constructing the Cerebras OpenAI client
    - Replace unbounded `const cerebrasModelCache: Record<string, any> = {}` with a `BoundedCache` class (max 20 entries, evict oldest key on overflow using a FIFO/LRU approach)
    - Add two-tier entry to `GROQ_MODEL_MAP` in `configureOpenAIAgents()`: add `'llama-3.3-70b-versatile': 'llama-3.3-70b-versatile'` as a passthrough for the capable tier; document lightweight vs capable tier distinction in a comment
    - Add exported `withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T>` function that retries on transient errors (network errors, HTTP 429, HTTP 5xx) using exponential backoff (`100ms * 2^attempt` with jitter); rethrows non-retryable 4xx errors immediately
    - Add a TODO comment in `getCerebrasModel()` documenting the deferred async migration path
    - _Bug_Condition: isBugCondition(getCerebrasModel) where CEREBRAS_API_KEY is empty AND no error is thrown; AND cerebrasModelCache has no size bound; AND GROQ_MODEL_MAP applies single flat tier_
    - _Expected_Behavior: getCerebrasModel throws immediately when API key is missing; cache evicts at 20 entries; two-tier routing supports both lightweight and capable models; withRetry retries up to 3 times on transient failures_
    - _Preservation: configureOpenAIAgents() still disables tracing, registers Groq default client, and patches OpenAIProvider.prototype.getModel as the first startup step_
    - _Requirements: 2.12, 2.13, 2.15, 2.16, 2.18_

  - [x] 3.2 Fix vocabulary-agent model name
    - In `backend/src/agents/vocabulary-agent/index.ts`, change `getCerebrasModel('zai-glm-4.7')` to `getCerebrasModel('llama3.3-70b')`
    - Uncomment `outputType: VocabularyResult`
    - _Bug_Condition: isBugCondition(vocabulary-agent) where model IS "zai-glm-4.7" (non-existent Cerebras model)_
    - _Expected_Behavior: vocabularyAgent uses getCerebrasModel('llama3.3-70b') so Cerebras API calls succeed_
    - _Preservation: vocabularyAgent continues to return JSON with `words` array containing word, meaning, example, difficulty_level, context fields (Requirement 3.2); temperature 0.8 preserved_
    - _Requirements: 2.10_

  - [-] 3.3 Fix definition-agent token limit and enable outputType
    - In `backend/src/agents/definition-agent/index.ts`, raise `maxTokens` from `200` to `500`
    - Uncomment `outputType: DefinitionResult`
    - _Bug_Condition: isBugCondition(definition-agent) where maxTokens < 500; AND outputType IS commented_out_
    - _Expected_Behavior: definitionAgent validates responses against DefinitionResult Zod schema; maxTokens 500 allows complete multi-sense definitions_
    - _Preservation: definitionAgent continues to return JSON with `definition` string field (Requirement 3.1); temperature 0.5 preserved_
    - _Requirements: 2.1, 2.11_

  - [-] 3.4 Fix exercise-agent model, prompt schema, and enable outputType
    - In `backend/src/agents/exercise-agent/index.ts`, change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`
    - Uncomment `outputType: ExerciseResult`
    - In `backend/src/agents/exercise-agent/prompt.md`, update the `## Response Format` JSON example to include all Zod-required fields: `hint`, `feedback`, `optionLabels`, `pairs`, `difficulty`
    - Updated format: `{"exercises": [{"word": "string", "type": "multiple_choice", "question": "string", "options": ["string"], "optionLabels": ["string"], "correctAnswer": "string", "explanation": "string", "difficulty": "easy", "hint": "string", "feedback": "string", "pairs": null}]}`
    - _Bug_Condition: isBugCondition(exercise-agent) where model IS "llama-3.1-8b-instant"; AND prompt.responseFormat DOES NOT include hint, feedback, optionLabels, pairs, difficulty; AND outputType IS commented_out_
    - _Expected_Behavior: exerciseAgent uses llama-3.3-70b-versatile; prompt format aligns with ExerciseResult Zod schema; Zod validation active_
    - _Preservation: exerciseAgent continues to return JSON with `exercises` array (Requirement 3.3); temperature 0.7 preserved; matching questions continue to shuffle pairs (Requirement 3.14)_
    - _Requirements: 2.1, 2.2, 2.6_

  - [-] 3.5 Fix quiz-agent model, add prompt Response Format section, and enable outputType
    - In `backend/src/agents/quiz-agent/index.ts`, change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`
    - Uncomment `outputType: QuizResult`
    - In `backend/src/agents/quiz-agent/prompt.md`, add a `## Response Format` section at the end with the full Zod-aligned schema including `hint`, `feedback`, `optionLabels`, `pairs`, `difficulty`
    - Updated format: `{"questions": [{"word": "string", "type": "multiple_choice", "question": "string", "options": ["string"], "optionLabels": ["string"], "correctAnswer": "string", "difficulty": "easy", "hint": "string", "feedback": "string", "pairs": null}]}`
    - _Bug_Condition: isBugCondition(quiz-agent) where model IS "llama-3.1-8b-instant"; AND prompt.responseFormat omits hint, feedback, optionLabels, pairs, difficulty; AND outputType IS commented_out_
    - _Expected_Behavior: quizAgent uses llama-3.3-70b-versatile; prompt format section aligns with QuizResult Zod schema; Zod validation active_
    - _Preservation: quizAgent continues to return JSON with `questions` array (Requirement 3.4); temperature 0.7 preserved; correctAnswer continues to use label strings A/B/C/D for multiple_choice/true_false/sentence_completion (Requirement 3.15)_
    - _Requirements: 2.1, 2.2, 2.7_

  - [-] 3.6 Fix reading-agent model, prompt schema, and enable outputType
    - In `backend/src/agents/reading-agent/index.ts`, change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`
    - Raise `maxTokens` from `1500` to `2500`
    - Uncomment `outputType: ReadingResult`
    - In `backend/src/agents/reading-agent/prompt.md`, update the `## Response Format` JSON example to match the ReadingResult Zod schema exactly: replace `passage`, `translation`, `wordCount`, `difficulty` with `text`, `highlighted_words`, `word_count`, `difficulty_level`, `theme`
    - Updated format: `{"title": "string", "text": "string", "highlighted_words": [{"word": "string", "definition": "string", "position": null}], "word_count": 123, "difficulty_level": "string", "theme": "string"}`
    - _Bug_Condition: isBugCondition(reading-agent) where model IS "llama-3.1-8b-instant"; AND prompt.responseFormat uses passage/translation/wordCount/difficulty INSTEAD OF text/highlighted_words/word_count/difficulty_level/theme; AND maxTokens < 2500; AND outputType IS commented_out_
    - _Expected_Behavior: readingAgent uses llama-3.3-70b-versatile with maxTokens 2500; prompt format aligns with ReadingResult Zod schema; Zod validation active; all fields resolve correctly_
    - _Preservation: readingAgent continues to return JSON representing a complete reading passage (Requirement 3.8); temperature 0.8 preserved_
    - _Requirements: 2.1, 2.3, 2.8_

  - [-] 3.7 Fix examples-agent prompt schema, token limit, and enable outputType
    - In `backend/src/agents/examples-agent/index.ts`, raise `maxTokens` from `800` to `1500`
    - Uncomment `outputType: ExamplesResult`
    - In `backend/src/agents/examples-agent/prompt.md`, update the `## Response Format` JSON schema to replace `"explanation"` with `"context_note"` to match the Zod schema
    - Updated format: `{"examples": [{"sentence": "string", "translation": "string", "context_note": "string"}]}`
    - _Bug_Condition: isBugCondition(examples-agent) where prompt.responseFormat uses field name "explanation" INSTEAD OF "context_note"; AND maxTokens < 1500; AND outputType IS commented_out_
    - _Expected_Behavior: examplesAgent prompt format uses context_note matching ExamplesResult Zod schema; maxTokens 1500 prevents truncation; Zod validation active_
    - _Preservation: examplesAgent continues to return JSON with `examples` array (Requirement 3.6); temperature 0.7 preserved_
    - _Requirements: 2.1, 2.4_

  - [~] 3.8 Fix similar-words-agent model, token limit, and enable outputType
    - In `backend/src/agents/similar-words-agent/index.ts`, change model from `'llama-3.1-8b-instant'` to `'llama-3.3-70b-versatile'`
    - Raise `maxTokens` from `1200` to `2000`
    - Uncomment `outputType: SimilarWordsResult`
    - _Bug_Condition: isBugCondition(similar-words-agent) where model IS "llama-3.1-8b-instant"; AND maxTokens < 2000; AND outputType IS commented_out_
    - _Expected_Behavior: similarWordsAgent uses llama-3.3-70b-versatile with maxTokens 2000; Zod validation active; complete synonyms and interchangeable_words arrays returned_
    - _Preservation: similarWordsAgent continues to return JSON with `synonyms` and `interchangeable_words` arrays (Requirement 3.7); temperature 0.7 preserved_
    - _Requirements: 2.1, 2.9_

  - [~] 3.9 Fix validation-agent schema, token limit, and enable outputType
    - In `backend/src/agents/validation-agent/schemas.ts`, add `correction: z.string().nullable()` field to the `ValidationResult` Zod schema to align with the prompt body instruction to return `correction`
    - In `backend/src/agents/validation-agent/index.ts`, raise `maxTokens` from `300` to `400`
    - Uncomment `outputType: ValidationResult`
    - In `backend/src/agents/validation-agent/prompt.md`, verify the `## Response Format` JSON example matches the updated Zod schema: `{"isValid": true, "correction": "string", "explanation": "string"}`
    - _Bug_Condition: isBugCondition(validation-agent) where prompt body instructs model to return "correction" but Zod schema omits it; AND maxTokens < 400; AND outputType IS commented_out_
    - _Expected_Behavior: ValidationResult Zod schema includes correction field; prompt body, prompt format section, and Zod definition are consistent; maxTokens 400 adequate_
    - _Preservation: validationAgent continues to return JSON with `isValid` boolean (Requirement 3.5); temperature 0.3 preserved_
    - _Requirements: 2.1, 2.5_

  - [~] 3.10 Fix language-validation-agent token limit and enable outputType
    - In `backend/src/agents/language-validation-agent/index.ts`, raise `maxTokens` from `500` to `800`
    - Uncomment `outputType: LanguageValidationResult`
    - _Bug_Condition: isBugCondition(language-validation-agent) where maxTokens < 800; AND outputType IS commented_out_
    - _Expected_Behavior: languageValidationAgent validates responses against LanguageValidationResult Zod schema; maxTokens 800 allows complete language parameter objects_
    - _Preservation: languageValidationAgent continues to return JSON with isValid, languageCode, standardizedName, parameters, explanation fields (Requirement 3.9); temperature 0.2 preserved_
    - _Requirements: 2.1_

  - [~] 3.11 Add retry and fallback for vision agents (image-analysis-agent and contextual-image-agent)
    - In service layer or invocation call sites for `imageAnalysisAgent` and `contextualImageAgent`, wrap `run()` calls with the `withRetry()` helper from `config.ts` (maxAttempts = 3)
    - Add a `try/catch` around vision agent invocations that logs `{ agent, model, error }` as a structured message and returns a typed fallback response (null or empty result) rather than propagating errors to the HTTP response layer
    - _Bug_Condition: isBugCondition(imageAnalysisAgent OR contextualImageAgent) where call fails AND no retry or fallback exists_
    - _Expected_Behavior: vision agent failures trigger up to 3 retry attempts with exponential backoff; on final failure, structured error is logged and fallback response returned to HTTP layer_
    - _Preservation: vision agents continue to use Cerebras-backed model as primary path (Requirement 3.10, 3.11); temperature 0.7 preserved_
    - _Requirements: 2.17, 2.18_

  - [-] 3.2 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - AI Agent Schema, Model, and Infrastructure Defects Fixed
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - The test from task 1 encodes the expected behavior for all four bug sub-conditions
    - When this test passes, it confirms:
      - Schema enforcement is active: bad-typed JSON is rejected by Zod validation
      - Prompt-schema alignment is correct: readingAgent and examplesAgent field names match Zod schemas
      - Correct models are in use: vocabulary-agent uses `llama3.3-70b`, exercise/quiz/reading/similar-words use `llama-3.3-70b-versatile`, definition-agent has maxTokens >= 500
      - Infrastructure is hardened: getCerebrasModel throws on missing API key, cache is bounded at 20 entries
    - Run bug condition exploration test from step 1
    - **EXPECTED OUTCOME**: Test PASSES (confirms all four bug categories are fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.15, 2.16, 2.18_

  - [-] 3.3 Verify preservation tests still pass
    - **Property 2: Preservation** - Existing Agent Output Contracts Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run all preservation property tests from step 2
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions introduced by fixes)
    - Specifically confirm:
      - All agents still return their expected top-level output field names
      - All temperature values remain unchanged across every agent
      - Exercise/quiz matching questions still shuffle pairs
      - Quiz correctAnswer still uses label strings for label-based question types
      - configureOpenAIAgents() still disables tracing and registers Groq client correctly

- [~] 4. Checkpoint — Ensure all tests pass
  - Run the full test suite: `cd backend && npx jest --forceExit`
  - Ensure all tests pass — bug condition exploration test (now passing = bug fixed), preservation tests (still passing = no regressions), and all unit tests
  - If any test fails, investigate and fix before marking this task complete
  - Ask the user if questions arise
