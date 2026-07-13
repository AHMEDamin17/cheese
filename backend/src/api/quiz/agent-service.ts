import { run } from '@openai/agents';
import { quizAgent } from '../../agents';
import { QuestionType, QuizResultType, QuestionWithId } from '../../agents/quiz-agent/schemas';

export class QuizAgentService {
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

  async generateQuestions(
    words: Array<{id: string, value: string, meaning: string}>, 
    context: string, 
    questionTypes: string[]
  ): Promise<QuestionWithId[]> {
    const wordsContext = words.map(w => `${w.value}: ${w.meaning}`).join('\n');
    const prompt = `Create quiz questions for these vocabulary words:

${wordsContext}

Learning Context: "${context}"

Use these question types: ${questionTypes.join(', ')}
Create exactly ${words.length} questions (one per word).
\nYou MUST respond with a valid JSON object matching the ExerciseResult schema.`;
    
    try {
      const response = await run(quizAgent, prompt);
      let result = this.parseOutput<any>(response.finalOutput);
      
      // Unwrap if Llama 3 returned an array directly or put it inside another key
      let questionsArray = result.questions;
      if (Array.isArray(result)) questionsArray = result;
      if (!questionsArray && result.quiz) questionsArray = result.quiz;
      
      if (!questionsArray || !Array.isArray(questionsArray)) {
        throw new Error('Invalid JSON structure: missing questions array');
      }
      
      // Map the returned exercises back to include word IDs
      const questionsWithIds = questionsArray.map(question => {
        const matchingWord = words.find(w => w.value.toLowerCase() === question.word.toLowerCase());
        return {
          ...question,
          wordId: matchingWord?.id || null
        };
      });
      
      return questionsWithIds;
    } catch (error) {
      console.error('Quiz question generation failed. Returning static fallback questions.', error);
      const fallbackQuestions: QuestionWithId[] = words.map((w) => {
        const rawOptions = [
          w.meaning,
          `A word related to ${context}`,
          `To practice and master ${context}`,
          `An alternative vocabulary term`
        ].sort(() => Math.random() - 0.5);

        const options = rawOptions;
        const optionLabels = ['A', 'B', 'C', 'D'];
        const correctIdx = rawOptions.indexOf(w.meaning);
        const correctAnswer = optionLabels[correctIdx];

        return {
          type: 'multiple_choice',
          word: w.value,
          question: `What does the word "${w.value}" mean?`,
          options,
          optionLabels,
          correctAnswer,
          difficulty: 'medium',
          hint: `Think about its usage in "${context}"`,
          feedback: `"${w.value}" means "${w.meaning}".`,
          pairs: null,
          wordId: w.id
        };
      });
      return fallbackQuestions;
    }
  }
}

export const quizAgentService = new QuizAgentService();