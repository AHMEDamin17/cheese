import { run } from '@openai/agents';
import { vocabularyAgent } from '../../agents';
import { VocabularyResultType, VocabularyWordType } from '../../agents/vocabulary-agent/schemas';

export class VocabularyAgentService {
  private tryParseTruncatedJSON(jsonStr: string): any {
    let tempStr = jsonStr.trim();
    let lastBraceIdx = tempStr.lastIndexOf('}');
    while (lastBraceIdx !== -1) {
      const candidate = tempStr.substring(0, lastBraceIdx + 1);
      try {
        return JSON.parse(candidate + ']}');
      } catch (e) {}
      try {
        return JSON.parse(candidate + ']');
      } catch (e) {}
      try {
        return JSON.parse(candidate);
      } catch (e) {}
      tempStr = tempStr.substring(0, lastBraceIdx);
      lastBraceIdx = tempStr.lastIndexOf('}');
    }
    throw new Error('JSON is not repairable');
  }

  private parseOutput<T>(output: any): T {
    if (typeof output === 'string') {
      try {
        let jsonStr = output.trim();
        const firstBrace = jsonStr.indexOf('{');
        const lastBrace = jsonStr.lastIndexOf('}');
        const firstBracket = jsonStr.indexOf('[');
        const lastBracket = jsonStr.lastIndexOf(']');
        
        let targetJson = '';
        if (firstBrace !== -1 && lastBrace !== -1) {
          if (firstBracket !== -1 && lastBracket !== -1 && firstBracket < firstBrace && lastBracket > lastBrace) {
            targetJson = jsonStr.substring(firstBracket, lastBracket + 1);
          } else {
            targetJson = jsonStr.substring(firstBrace, lastBrace + 1);
          }
        } else if (firstBracket !== -1 && lastBracket !== -1) {
          targetJson = jsonStr.substring(firstBracket, lastBracket + 1);
        } else {
          targetJson = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
        }

        let parsed;
        try {
          parsed = JSON.parse(targetJson);
        } catch (jsonError) {
          console.warn('JSON parsing failed. Attempting to repair truncated JSON...');
          parsed = this.tryParseTruncatedJSON(targetJson);
        }
        
        // Handle LLM schema hallucinations (value -> word, exampleSentence -> example)
        if (parsed && Array.isArray(parsed.words)) {
          parsed.words = parsed.words.map((w: any) => ({
            ...w,
            word: w.word || w.value,
            example: w.example || w.exampleSentence
          }));
        }
        
        return parsed as T;
      } catch (e) {
        console.error('JSON Extraction and repair failed. Raw output was:', output);
        throw new Error('Failed to parse agent response');
      }
    }
    return output as unknown as T;
  }

  async generateWords(count: number, difficulty: string, context: string, baseLanguage: string, targetLanguage: string, excludeWords: string[]): Promise<VocabularyWordType[]> {
    const prompt = `Generate ${count} ${difficulty}-level vocabulary words for the context "${context}". Generate words in ${targetLanguage} with definitions in ${baseLanguage}. Exclude these words: ${excludeWords.join(', ')}.\n\nYou MUST respond with a valid JSON object matching the VocabularyResult schema.`;
    
    try {
      const response = await run(vocabularyAgent, prompt);
      const result = this.parseOutput<VocabularyResultType>(response.finalOutput);
      return result.words;
    } catch (error) {
      console.error('Vocabulary generation failed (e.g. rate limit). Falling back to static words.', error);
      // Fallback response to prevent UI from breaking
      const fallbackWords: VocabularyWordType[] = Array(count).fill(null).map((_, i) => ({
        word: `Fallback Word ${i + 1}`,
        meaning: `Meaning of Fallback Word ${i + 1}`,
        example: `This is an example sentence using Fallback Word ${i + 1} about ${context}.`,
        difficulty_level: (['basic', 'intermediate', 'advanced'].includes(difficulty) ? difficulty : 'intermediate') as any,
        context: context || null
      }));
      return fallbackWords;
    }
  }

  async getWordDetails(word: string, context: string, baseLanguage: string, targetLanguage: string): Promise<VocabularyWordType> {
    const prompt = `Provide detailed information about the word "${word}" in the context of "${context}". The word is in ${targetLanguage} and the definition should be in ${baseLanguage}. The example sentence must be in ${targetLanguage}.\n\nYou MUST respond with a valid JSON object matching the VocabularyResult schema.`;
    const response = await run(vocabularyAgent, prompt);
    const result = this.parseOutput<VocabularyResultType>(response.finalOutput);
    if (!result || !result.words || result.words.length === 0) {
      return {
        word,
        meaning: `Meaning of ${word}`,
        example: `This is an example sentence using ${word} in the context of ${context}.`,
        difficulty_level: 'intermediate',
        context: context || null
      };
    }
    return result.words[0]; // Get first word from response
  }
}

export const vocabularyAgentService = new VocabularyAgentService();