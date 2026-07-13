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

        try {
          return JSON.parse(targetJson) as T;
        } catch (jsonError) {
          console.warn('JSON parsing failed. Attempting to repair truncated JSON...');
          return this.tryParseTruncatedJSON(targetJson) as T;
        }
      } catch (e) {
        console.error('JSON Extraction and repair failed. Raw output was:', output);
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
    
    try {
      const similarWordsResponse = await run(similarWordsAgent, prompt);
      let result = this.parseOutput<any>(similarWordsResponse.finalOutput);
      
      // Unwrap if Llama 3 put it inside a parent key
      if (result && result.similarWords && !result.synonyms) result = result.similarWords;
      if (result && result.similar_words && !result.synonyms) result = result.similar_words;
      
      // Ensure required arrays exist
      if (!result) {
        return { synonyms: [], interchangeable_words: [] };
      }
      if (!result.synonyms) result.synonyms = [];
      if (!result.interchangeable_words) result.interchangeable_words = [];
      
      return result;
    } catch (error) {
      console.error('Similar words generation failed (e.g. rate limit). Falling back.', error);
      
      return {
        synonyms: [],
        interchangeable_words: []
      };
    }
  }

  async generateLightReading(words: Array<{value: string, meaning: string}>, context: string, baseLanguage: string, targetLanguage: string): Promise<ReadingResultType> {
    const prompt = `Create an intermediate-level reading passage in ${targetLanguage} that incorporates these vocabulary words: ${words.map(w => `${w.value} (${w.meaning})`).join(', ')}. Context: "${context}". The passage should be suitable for ${baseLanguage} speakers learning ${targetLanguage}.\n\nYou MUST respond with a valid JSON object matching the ReadingResult schema.`;
    
    try {
      const reading = await run(readingAgent, prompt);
      const result = this.parseOutput<ReadingResultType>(reading.finalOutput);
      
      // Ensure result has required arrays
      if (!result.highlighted_words) {
        result.highlighted_words = [];
      }
      if (!result.text) {
        result.text = '';
      }
      
      return result;
    } catch (error) {
      console.error('Light reading generation failed (e.g. rate limit). Falling back to static reading.', error);
      
      const vocabularyWords = words.map(w => w.value).join(', ');
      
      // Fallback object matching ReadingResultType
      return {
        title: `Learning about ${context}`,
        text: `This is a practice reading passage about ${context}. In this passage, you can practice the following words: ${vocabularyWords}. By studying these words, you can improve your understanding of ${context} in ${targetLanguage}. Keep practicing every day to expand your vocabulary!`,
        highlighted_words: words.map((w, index) => ({
          word: w.value,
          definition: w.meaning,
          position: index
        })),
        word_count: 50,
        difficulty_level: 'intermediate',
        theme: context
      };
    }
  }
}

export const wordAgentService = new WordAgentService();