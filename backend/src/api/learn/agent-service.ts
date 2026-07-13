import { run } from '@openai/agents';
import { exerciseAgent } from '../../agents';
import { ExerciseResultType, ExerciseType, ExerciseWithId } from '../../agents/exercise-agent/schemas';

export class LearnAgentService {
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

  async generateExercises(
    words: Array<{id: string, value: string, meaning: string}>, 
    context: string, 
    exerciseTypes: string[], 
    baseLanguage: string, 
    targetLanguage: string
  ): Promise<ExerciseWithId[]> {
    const wordsContext = words.map(w => `${w.value}: ${w.meaning}`).join('\n');
    const prompt = `Create learning exercises for these ${targetLanguage} vocabulary words for ${baseLanguage}-speaking learners:

${wordsContext}

Learning Context: "${context}"

Use these exercise types: ${exerciseTypes.join(', ')}
Create exactly ${words.length} exercises (one per word).
\nYou MUST respond with a valid JSON object matching the ExerciseResult schema.`;
    
    try {
      const response = await run(exerciseAgent, prompt);
      const result = this.parseOutput<ExerciseResultType>(response.finalOutput);
      
      const exercisesWithIds = result.exercises.map(exercise => {
        const matchingWord = words.find(w => w.value.toLowerCase() === exercise.word.toLowerCase());
        return {
          ...exercise,
          wordId: matchingWord?.id || null
        };
      });
      return exercisesWithIds;
    } catch (error) {
      console.error('Learning exercise generation failed. Returning static fallback exercises.', error);
      const fallbackExercises: ExerciseWithId[] = words.map((w) => {
        const rawOptions = [
          w.meaning,
          `To build something related to ${context}`,
          `A vocabulary term used in ${context}`,
          `An incorrect fallback option`
        ].sort(() => Math.random() - 0.5);

        const options = ['A', 'B', 'C', 'D'];
        const optionLabels = rawOptions;
        const correctIdx = rawOptions.indexOf(w.meaning);
        const correctAnswer = options[correctIdx];

        return {
          wordId: w.id,
          type: 'multiple_choice',
          word: w.value,
          question: `What is the meaning of the word "${w.value}" in English?`,
          options,
          optionLabels,
          correctAnswer,
          difficulty: 'medium',
          hint: `It has to do with "${context}"`,
          feedback: `"${w.value}" translates to "${w.meaning}".`,
          pairs: null
        } as ExerciseWithId;
      });
      return fallbackExercises;
    }
  }
}

export const learnAgentService = new LearnAgentService();