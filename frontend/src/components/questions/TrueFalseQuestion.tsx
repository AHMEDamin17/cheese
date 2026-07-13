import React from 'react';
import { Exercise, Question } from '../../types';
import { FaCheck } from 'react-icons/fa';

interface TrueFalseQuestionProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const TrueFalseQuestion: React.FC<TrueFalseQuestionProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered,
  isCorrect
}) => {
  const optionsToRender = (() => {
    if (!question.options || !question.optionLabels) {
      return [
        { label: 'A', text: 'True' },
        { label: 'B', text: 'False' }
      ];
    }
    
    // Check if the AI accidentally swapped options and optionLabels
    const hasLabels = question.optionLabels.length === question.options.length;
    const isSwapped = hasLabels && question.optionLabels[0].length > 4 && question.options[0].length <= 2;
    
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
  const isSwapped = hasLabels && question.optionLabels![0].length > 4 && (question.options?.[0].length || 0) <= 2;

  const getOptionState = (label: string) => {
    if (!isAnswered) {
      return selectedAnswer === label ? 'selected' : 'default';
    }
    
    let correctLabel = question.correctAnswer;
    if (question.options && question.optionLabels) {
      const targetOptions = isSwapped ? question.optionLabels : question.options;
      const targetLabels = isSwapped ? question.options : question.optionLabels;
      
      const idx = targetOptions.indexOf(question.correctAnswer);
      if (idx !== -1) {
        correctLabel = targetLabels[idx];
      }
    } else if (question.options && question.options.indexOf(question.correctAnswer) !== -1) {
      correctLabel = String.fromCharCode(65 + question.options.indexOf(question.correctAnswer));
    } else {
      // Fallback for missing options/labels (True/False specific)
      if (question.correctAnswer.toLowerCase() === 'true') correctLabel = 'A';
      else if (question.correctAnswer.toLowerCase() === 'false') correctLabel = 'B';
    }
      
    if (label === correctLabel) return 'correct';
    if (selectedAnswer === label) return 'incorrect';
    return 'disabled';
  };

  const getStateClasses = (state: string) => {
    switch (state) {
      case 'selected':
        return 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm transform scale-[1.01] z-10';
      case 'correct':
        return 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm z-10';
      case 'incorrect':
        return 'border-[var(--destructive)] bg-[var(--danger-soft)] shadow-sm z-10';
      case 'disabled':
        return 'border-[var(--border)] bg-[var(--surface)] opacity-60 cursor-not-allowed';
      default:
        return 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--surface-alt)] hover:-translate-y-0.5 hover:shadow-sm cursor-pointer';
    }
  };

  return (
    <div className="space-y-4">
      {optionsToRender.map((option) => {
        const state = getOptionState(option.label);
        const isSelectedAndCorrect = isAnswered && state === 'correct' && selectedAnswer === option.label;
        const isSelectedAndIncorrect = isAnswered && state === 'incorrect' && selectedAnswer === option.label;
        
        return (
          <button 
            key={option.label}
            onClick={() => !isAnswered && onAnswerChange(option.label)}
            disabled={isAnswered}
            className={`group w-full relative flex items-center gap-4 p-4 md:p-5 rounded-2xl border-2 transition-all duration-300 ease-out text-left overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 ${getStateClasses(state)} ${!isAnswered ? 'active:scale-[0.98]' : ''}`}
          >
            <div className={`flex items-center justify-center w-8 h-8 rounded-lg text-sm font-bold shrink-0 transition-colors duration-300 ${
              isSelectedAndCorrect ? 'bg-[var(--accent)] text-white shadow-md shadow-[var(--accent)]/20' :
              isSelectedAndIncorrect ? 'bg-[var(--destructive)] text-white shadow-md shadow-[var(--destructive)]/20' :
              state === 'correct' ? 'bg-[var(--accent)] text-white shadow-md shadow-[var(--accent)]/20' :
              state === 'selected' ? 'bg-[var(--accent)] text-white shadow-md shadow-[var(--accent)]/20' :
              'bg-[var(--surface-alt)] text-[var(--text-secondary)] border border-[var(--border)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent)]'
            }`}>
              {isSelectedAndCorrect || (isAnswered && state === 'correct') ? <FaCheck className="text-[14px]" /> : option.label}
            </div>
            
            <div className="flex flex-col flex-1 py-1">
              <span className={`text-[16px] md:text-[17px] font-medium leading-relaxed transition-colors duration-300 ${
                (state === 'correct' || state === 'selected') ? 'text-[var(--accent)]' :
                state === 'incorrect' ? 'text-[var(--destructive)]' :
                'text-[var(--foreground)]'
              }`}>
                {option.text}
              </span>
              
              <div className={`overflow-hidden transition-all duration-300 ease-out ${
                (isSelectedAndCorrect || isSelectedAndIncorrect) ? 'max-h-12 opacity-100 mt-1' : 'max-h-0 opacity-0 mt-0'
              }`}>
                {isSelectedAndCorrect && (
                  <span className="block text-[14px] text-[var(--accent)] font-medium">
                    Excellent! That's correct.
                  </span>
                )}
                {isSelectedAndIncorrect && (
                  <span className="block text-[14px] text-[var(--destructive)] font-medium">
                    Not quite right.
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};