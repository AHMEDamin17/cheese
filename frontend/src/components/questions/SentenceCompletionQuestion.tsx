import React from 'react';
import { Exercise, Question } from '../../types';

interface SentenceCompletionQuestionProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const SentenceCompletionQuestion: React.FC<SentenceCompletionQuestionProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered
}) => {
  const optionsToRender = (() => {
    if (!question.options) return [];
    
    // Check if the AI accidentally swapped options and optionLabels
    const hasLabels = question.optionLabels && question.optionLabels.length === question.options.length;
    const isSwapped = hasLabels && question.optionLabels![0].length > 5 && question.options[0].length <= 2;
    
    if (hasLabels) {
      return question.options.map((option, index) => ({
        label: isSwapped ? option : question.optionLabels![index],
        text: isSwapped ? question.optionLabels![index] : option
      }));
    }
    
    return question.options.map((option, index) => ({
      label: String.fromCharCode(65 + index), // A, B, C, D
      text: option
    }));
  })();

  const hasLabels = question.optionLabels && question.optionLabels.length === (question.options?.length || 0);
  const isSwapped = hasLabels && question.optionLabels![0].length > 5 && (question.options?.[0].length || 0) <= 2;

  const correctLabel = (() => {
    if (!question.options) return question.correctAnswer;
    
    if (hasLabels) {
      const targetOptions = isSwapped ? question.optionLabels! : question.options;
      const targetLabels = isSwapped ? question.options : question.optionLabels!;
      
      const idx = targetOptions.indexOf(question.correctAnswer);
      if (idx !== -1) return targetLabels[idx];
      
      return question.correctAnswer;
    }
    
    const idx = question.options.indexOf(question.correctAnswer);
    if (idx !== -1) return String.fromCharCode(65 + idx);
    
    return question.correctAnswer;
  })();

  const getOptionState = (label: string) => {
    if (!isAnswered) {
      return selectedAnswer === label ? 'selected' : 'default';
    }
    
    if (label === correctLabel) return 'correct';
    if (selectedAnswer === label) return 'incorrect';
    return 'disabled';
  };

  const getStateClasses = (state: string) => {
    switch (state) {
      case 'selected':
        return 'border-[var(--accent)] bg-[var(--accent-soft)]';
      case 'correct':
        return 'border-green-500 bg-green-50';
      case 'incorrect':
        return 'border-red-500 bg-red-50';
      case 'disabled':
        return 'border-[var(--border)] bg-[var(--surface-alt)] opacity-60 cursor-not-allowed';
      default:
        return 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] cursor-pointer';
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {optionsToRender.map((option) => {
          const state = getOptionState(option.label);
          
          return (
            <label 
              key={option.label}
              className={`flex items-start gap-4 p-5 rounded-2xl border-2 transition-all ${getStateClasses(state)} ${!isAnswered ? 'cursor-pointer active:scale-[0.98]' : ''}`}
            >
              <input 
                type="radio" 
                name="scq"
                value={option.label}
                checked={selectedAnswer === option.label}
                onChange={() => !isAnswered && onAnswerChange(option.label)}
                disabled={isAnswered}
                className="mt-1 w-5 h-5 text-[var(--accent)] border-[var(--border)] focus:ring-[var(--accent)] cursor-pointer disabled:cursor-not-allowed"
              />
              <div className="flex-1 text-[var(--foreground)] text-lg">
                <span className="font-bold font-serif mr-2">{option.label}.</span>
                {option.text}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
};