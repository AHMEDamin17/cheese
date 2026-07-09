import { run } from '@openai/agents';
import { 
  definitionAgent, 
  validationAgent, 
  examplesAgent, 
  similarWordsAgent, 
  readingAgent 
} from '../../agents';
import { DefinitionResultType } from '../../agents/definition-agent/schemas';
import { ValidationResultType } from '../../agents/validation-agent/schemas';
import { ExamplesResultType, SentenceExampleType } from '../../agents/examples-agent/schemas';
import { SimilarWordsResultType } from '../../agents/similar-words-agent/schemas';
import { ReadingResultType } from '../../agents/reading-agent/schemas';
export class WordAgentService {
  private parseOutput<T>(output: any): T {
    if (typeof output === 'string') {
      try {
        const cleaned = output.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleaned) as T;
      } catch (e) {
        throw new Error('Failed to parse agent response');
      }
    }
    return output as unknown as T;
  }

  async generateDefinition(word: string, context: string, baseLanguage: string, targetLanguage: string): Promise<string> {
    const prompt = `Generate a clear definition for the word "${word}" in the context of "${context}". The word is in ${targetLanguage} and the definition should be in ${baseLanguage}.\n\nYou MUST respond with a valid JSON object matching the DefinitionResult schema.`;
    const response = await run(definitionAgent, prompt);
    const result = this.parseOutput<DefinitionResultType>(response.finalOutput);
    return result.definition;
  }

  async validateAnswer(userAnswer: string, correctAnswer: string, context: string, baseLanguage: string, targetLanguage: string): Promise<ValidationResultType> {
    const prompt = `Validate if the user's answer "${userAnswer}" is correct for the expected answer "${correctAnswer}". Context: ${context || 'General language exercise'}. User speaks ${baseLanguage} and is learning ${targetLanguage}.\n\nYou MUST respond with a valid JSON object matching the ValidationResult schema.`;
    const result = await run(validationAgent, prompt);
    return this.parseOutput<ValidationResultType>(result.finalOutput);
  }

  async generateExamples(word: string, meaning: string, context: string, baseLanguage: string, targetLanguage: string): Promise<SentenceExampleType[]> {
    const prompt = `Generate 3-5 sentence examples for the word "${word}" with meaning "${meaning}" in the context of "${context}". Examples should be in ${targetLanguage} with explanations in ${baseLanguage}.\n\nYou MUST respond with a valid JSON object matching the ExamplesResult schema.`;
    const response = await run(examplesAgent, prompt);
    const result = this.parseOutput<ExamplesResultType>(response.finalOutput);
    return result.examples;
  }

  async generateSimilarWords(word: string, meaning: string, context: string, baseLanguage: string, targetLanguage: string): Promise<SimilarWordsResultType> {
    const prompt = `Find similar words and synonyms for the word "${word}" with meaning "${meaning}" in the context of "${context}". Find words in ${targetLanguage} with definitions in ${baseLanguage}.\n\nYou MUST respond with a valid JSON object matching the SimilarWordsResult schema.`;
    const similarWords = await run(similarWordsAgent, prompt);
    return this.parseOutput<SimilarWordsResultType>(similarWords.finalOutput);
  }

  async generateLightReading(words: Array<{value: string, meaning: string}>, context: string, baseLanguage: string, targetLanguage: string): Promise<ReadingResultType> {
    const prompt = `Create an intermediate-level reading passage in ${targetLanguage} that incorporates these vocabulary words: ${words.map(w => `${w.value} (${w.meaning})`).join(', ')}. Context: "${context}". The passage should be suitable for ${baseLanguage} speakers learning ${targetLanguage}.\n\nYou MUST respond with a valid JSON object matching the ReadingResult schema.`;
    const reading = await run(readingAgent, prompt);
    return this.parseOutput<ReadingResultType>(reading.finalOutput);
  }
}

export const wordAgentService = new WordAgentService();