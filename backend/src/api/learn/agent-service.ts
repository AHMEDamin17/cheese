import { run } from '@openai/agents';
import { exerciseAgent } from '../../agents';
import { ExerciseResultType, ExerciseType } from '../../agents/exercise-agent/schemas';

export class LearnAgentService {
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

  async generateExercises(
    words: Array<{id: string, value: string, meaning: string}>, 
    context: string, 
    exerciseTypes: string[], 
    baseLanguage: string, 
    targetLanguage: string
  ): Promise<ExerciseType[]> {
    const wordsContext = words.map(w => `${w.value}: ${w.meaning}`).join('\n');
    const prompt = `Create learning exercises for these ${targetLanguage} vocabulary words for ${baseLanguage}-speaking learners:

${wordsContext}

Learning Context: "${context}"

Use these exercise types: ${exerciseTypes.join(', ')}
Create exactly ${words.length} exercises (one per word).
\nYou MUST respond with a valid JSON object matching the ExerciseResult schema.`;
    
    const response = await run(exerciseAgent, prompt);
    const result = this.parseOutput<ExerciseResultType>(response.finalOutput);
    return result.exercises;
  }
}

export const learnAgentService = new LearnAgentService();