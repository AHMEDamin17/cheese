# Bugfix Requirements Document

## Introduction

The WordPecker language learning backend contains a cluster of interrelated defects across its entire AI agent system. These defects span four concern areas: (1) structured output validation is disabled on every agent, causing silent JSON failures; (2) several agents use model configurations (model choice, token limits, temperature) that are mismatched to their task complexity; (3) prompt schema declarations diverge from the Zod schemas used in code, so valid responses are mis-parsed; and (4) the agent infrastructure — Cerebras client construction, model routing, and the cache — contains reliability hazards. Together these defects degrade output quality, cause unpredictable crashes, and silently corrupt learning content served to users.

---

## Bug Analysis

### Current Behavior (Defect)

**Structured Output / Schema Enforcement**

1.1 WHEN any agent (definition, vocabulary, exercise, quiz, validation, examples, similar-words, reading, language-validation, image-analysis, image-generation, contextual-image) receives a model response THEN the system skips Zod schema validation because `outputType` is commented out in every agent constructor, allowing malformed or incomplete JSON to propagate to callers

1.2 WHEN the exercise-agent or quiz-agent returns a response THEN the system accepts an object missing the `hint`, `feedback`, `optionLabels`, `pairs`, and `difficulty` fields because the prompt's `## Response Format` JSON example only lists `word`, `type`, `question`, `options`, `correctAnswer`, and `explanation`, creating a mismatch against the full Zod schema that includes all those fields

1.3 WHEN the reading-agent returns a response THEN the system receives a JSON object with keys `title`, `passage`, `translation`, `wordCount`, and `difficulty` because the prompt schema uses those names, while the Zod schema expects `title`, `text`, `highlighted_words`, `word_count`, `difficulty_level`, and `theme`, causing key-mapping failures

1.4 WHEN the examples-agent returns a response THEN the system receives objects with key `explanation` because the prompt schema uses that name, while the Zod schema uses `context_note`, causing fields to be undefined

1.5 WHEN the validation-agent returns a response THEN the system receives a JSON object with only `isValid` and `explanation` because the prompt schema omits the `correction` field that the prompt body instructs the model to include, while the Zod schema only defines `isValid` and `explanation` — the prompt body and schema are inconsistent about whether `correction` is required

**Model Selection / Capacity**

1.6 WHEN the exercise-agent generates exercises for a word THEN the system uses `llama-3.1-8b-instant` (8B parameters) which produces lower-quality distractors, weaker explanations, and less nuanced `matching` pairs than a larger model would

1.7 WHEN the quiz-agent generates assessment questions THEN the system uses `llama-3.1-8b-instant` which produces questions with weak distractors and inadequate `hint`/`feedback` content because an 8B model has insufficient reasoning capacity for multi-type quiz generation

1.8 WHEN the reading-agent generates a passage for advanced difficulty THEN the system uses `llama-3.1-8b-instant` with `maxTokens: 1500` and the prompt targets 150–400 words, but an advanced passage naturally requires richer vocabulary and sentence structures that cause the 8B model to truncate or degrade quality

1.9 WHEN the similar-words-agent generates synonyms and interchangeable words with examples THEN the system uses `maxTokens: 1200` which is insufficient to return both full `synonyms` and `interchangeable_words` arrays with `word`, `definition`, `example`, and `usage_note` fields for all entries

1.10 WHEN the vocabulary-agent is called THEN the system attempts to use model `zai-glm-4.7` on Cerebras which does not exist in the Cerebras model catalogue, causing the Cerebras API to return an error or return content from an unexpected model

1.11 WHEN the definition-agent is called THEN the system uses `maxTokens: 200` which can truncate definitions for words with multiple senses, compound explanations, or part-of-speech notes, producing incomplete output

**Infrastructure / Reliability**

1.12 WHEN `getCerebrasModel()` is called and `CEREBRAS_API_KEY` is not set in the environment THEN the system constructs a Cerebras client with an empty string API key and no error is thrown at construction time, deferring the failure until the first API call

1.13 WHEN `getCerebrasModel()` is called THEN the system uses synchronous `require()` inside a module-level function in an otherwise async codebase, bypassing the ES module import chain established in `configureOpenAIAgents()` and risking module initialisation race conditions

1.14 WHEN agents are initialised at module load time THEN `getCerebrasModel()` is called synchronously before `configureOpenAIAgents()` has finished setting up the default Groq client, because the model instances are created at import time rather than after async configuration completes

1.15 WHEN the `cerebrasModelCache` grows over time THEN the system does not evict entries and the cache has no size limit, causing unbounded memory growth in long-running server processes

1.16 WHEN the `GROQ_MODEL_MAP` in `config.ts` routes all GPT model names to `llama-3.1-8b-instant` regardless of the calling agent's complexity requirements THEN the system applies a flat, undifferentiated routing policy with no way to assign a more capable model (e.g. `llama-3.3-70b-versatile`) to specific agents without changing hardcoded values

1.17 WHEN a vision agent call to `gemma-4-31b` fails (API error, rate limit, unavailable model) THEN the system has no fallback path and the error propagates directly to the caller without retry or alternative model

1.18 WHEN any agent call fails due to a transient network error or rate-limit response THEN the system has no retry logic, causing the request to fail immediately without attempting recovery

---

### Expected Behavior (Correct)

**Structured Output / Schema Enforcement**

2.1 WHEN any agent receives a model response THEN the system SHALL validate the parsed JSON against the agent's Zod schema via `outputType` before returning it to callers, rejecting or flagging responses that do not conform

2.2 WHEN the exercise-agent or quiz-agent receives a model response THEN the system SHALL parse objects that include `hint`, `feedback`, `optionLabels`, `pairs`, and `difficulty` fields because the prompt's `## Response Format` schema SHALL be updated to match the full Zod schema

2.3 WHEN the reading-agent receives a model response THEN the system SHALL parse objects using keys `title`, `text`, `highlighted_words`, `word_count`, `difficulty_level`, and `theme` because the prompt's `## Response Format` schema SHALL be updated to match the Zod schema in `reading-agent/schemas.ts`

2.4 WHEN the examples-agent receives a model response THEN the system SHALL parse objects where each example contains a `context_note` field (not `explanation`) because the prompt's schema SHALL be updated to use the key name that matches the Zod schema

2.5 WHEN the validation-agent receives a model response THEN the system SHALL parse a consistent object where `isValid`, `explanation`, and `correction` are defined according to a single authoritative schema that aligns between the prompt body, the prompt format section, and the Zod definition

**Model Selection / Capacity**

2.6 WHEN the exercise-agent generates exercises THEN the system SHALL use a model with at least 70B parameters (e.g. `llama-3.3-70b-versatile`) to produce high-quality distractors, nuanced matching pairs, and meaningful hints and feedback

2.7 WHEN the quiz-agent generates assessment questions THEN the system SHALL use a model with at least 70B parameters to produce well-differentiated distractors and substantive hint/feedback content appropriate for assessment

2.8 WHEN the reading-agent generates a passage THEN the system SHALL use a model with at least 70B parameters and `maxTokens` of at least 2000 to support advanced-level passages without truncation or quality degradation

2.9 WHEN the similar-words-agent generates synonyms and interchangeable words THEN the system SHALL use `maxTokens` of at least 2000 to ensure complete `synonyms` and `interchangeable_words` arrays with all required sub-fields are returned

2.10 WHEN the vocabulary-agent is called THEN the system SHALL use a Cerebras model that exists in the Cerebras model catalogue (e.g. `llama-3.3-70b`) so API calls succeed and return well-formed vocabulary content

2.11 WHEN the definition-agent is called THEN the system SHALL use `maxTokens` of at least 500 to allow complete definitions including part of speech, primary sense, and usage hints without truncation

**Infrastructure / Reliability**

2.12 WHEN `getCerebrasModel()` is called and `CEREBRAS_API_KEY` is not set THEN the system SHALL throw a descriptive error immediately at construction time rather than creating a silently broken client

2.13 WHEN `getCerebrasModel()` is called THEN the system SHALL use dynamic `import()` consistent with the async module pattern already used in `configureOpenAIAgents()`, eliminating synchronous `require()` calls

2.14 WHEN agents that depend on the Cerebras client are used THEN the system SHALL ensure `configureOpenAIAgents()` has completed before any Cerebras model instance is constructed, preventing initialisation race conditions

2.15 WHEN the `cerebrasModelCache` is used THEN the system SHALL enforce a maximum entry count and/or a TTL so that stale or excessive cache entries are evicted and memory growth is bounded

2.16 WHEN the `GROQ_MODEL_MAP` routes model names THEN the system SHALL support at minimum two tiers — a lightweight model for simple tasks (definition, validation, language-validation) and a capable model for complex tasks (exercise, quiz, reading, similar-words) — so that routing decisions reflect actual task complexity

2.17 WHEN a vision agent call fails THEN the system SHALL attempt at least one retry before propagating the error, and SHALL log a structured error message identifying the agent name, model, and failure reason

2.18 WHEN any agent call encounters a transient failure (network error, 429 rate-limit, 5xx server error) THEN the system SHALL retry the call with exponential backoff for up to three attempts before returning an error to the caller

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the definition-agent is called with a valid word and base language THEN the system SHALL CONTINUE TO return a JSON object containing a `definition` string field

3.2 WHEN the vocabulary-agent is called with a context and difficulty level THEN the system SHALL CONTINUE TO return a JSON object containing a `words` array with `word`, `meaning`, `example`, `difficulty_level`, and `context` fields

3.3 WHEN the exercise-agent is called with a word and difficulty THEN the system SHALL CONTINUE TO return a JSON object containing an `exercises` array

3.4 WHEN the quiz-agent is called with vocabulary words THEN the system SHALL CONTINUE TO return a JSON object containing a `questions` array

3.5 WHEN the validation-agent is called with a student answer and expected answer THEN the system SHALL CONTINUE TO return a JSON object containing an `isValid` boolean field

3.6 WHEN the examples-agent is called with a word and context THEN the system SHALL CONTINUE TO return a JSON object containing an `examples` array

3.7 WHEN the similar-words-agent is called with a word THEN the system SHALL CONTINUE TO return a JSON object containing `synonyms` and `interchangeable_words` arrays

3.8 WHEN the reading-agent is called with vocabulary words and difficulty THEN the system SHALL CONTINUE TO return a JSON object representing a complete reading passage

3.9 WHEN the language-validation-agent is called with a language name THEN the system SHALL CONTINUE TO return a JSON object containing `isValid`, `languageCode`, `standardizedName`, `parameters`, and `explanation` fields

3.10 WHEN the image-analysis-agent is called with an image and user description THEN the system SHALL CONTINUE TO return vocabulary recommendations and feedback

3.11 WHEN the contextual-image-agent is called with a context THEN the system SHALL CONTINUE TO return `searchQuery` and `enhancedContext` fields

3.12 WHEN `configureOpenAIAgents()` is called during application startup THEN the system SHALL CONTINUE TO disable tracing, register the Groq default client, and patch `OpenAIProvider.prototype.getModel` before any agent is invoked

3.13 WHEN agents with `temperature` values already set appropriately for their task (e.g. validation agents at 0.2–0.3, creative agents at 0.7–0.8) are updated THEN the system SHALL CONTINUE TO use those same temperature values

3.14 WHEN the exercise-agent generates a `matching` type exercise THEN the system SHALL CONTINUE TO shuffle the `pairs` array so words and definitions do not appear in matching order

3.15 WHEN the quiz-agent generates `multiple_choice` or `sentence_completion` questions THEN the system SHALL CONTINUE TO set `options`, `optionLabels`, and `correctAnswer` as label strings (A/B/C/D), not as the option text itself
