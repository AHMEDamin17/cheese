import { run } from '@openai/agents';
import { vocabularyAgent } from '../../agents';
import { VocabularyResultType, VocabularyWordType } from '../../agents/vocabulary-agent/schemas';

export class VocabularyAgentService {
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

  async generateWords(count: number, difficulty: string, context: string, baseLanguage: string, targetLanguage: string, excludeWords: string[]): Promise<VocabularyWordType[]> {
    const prompt = `Generate ${count} ${difficulty}-level vocabulary words for the context "${context}". Generate words in ${targetLanguage} with definitions in ${baseLanguage}. Exclude these words: ${excludeWords.join(', ')}.\n\nYou MUST respond with a valid JSON object matching the VocabularyResult schema.`;
    const response = await run(vocabularyAgent, prompt);
    const result = this.parseOutput<VocabularyResultType>(response.finalOutput);
    return result.words;
  }

  async getWordDetails(word: string, context: string, baseLanguage: string, targetLanguage: string): Promise<VocabularyWordType> {
    const prompt = `Provide detailed information about the word "${word}" in the context of "${context}". The word is in ${targetLanguage} and the definition should be in ${baseLanguage}. The example sentence must be in ${targetLanguage}.\n\nYou MUST respond with a valid JSON object matching the VocabularyResult schema.`;
    const response = await run(vocabularyAgent, prompt);
    const result = this.parseOutput<VocabularyResultType>(response.finalOutput);
    return result.words[0]; // Get first word from response
  }
}

export const vocabularyAgentService = new VocabularyAgentService();