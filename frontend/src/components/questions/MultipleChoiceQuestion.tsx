import React from 'react';
import { Exercise, Question } from '../../types';
import { FaCheck } from 'react-icons/fa';

interface MultipleChoiceQuestionProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const MultipleChoiceQuestion: React.FC<MultipleChoiceQuestionProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered,
  isCorrect
}) => {
  const optionsToRender = question.options && question.optionLabels
    ? question.options.map((option, index) => ({
        label: question.optionLabels![index],
        text: option
      }))
    : (question.options ? question.options.map((option, index) => ({
        label: String.fromCharCode(65 + index), // A, B, C, D
        text: option
      })) : []);

  const correctLabel = question.options && question.optionLabels 
    ? question.optionLabels[question.options.indexOf(question.correctAnswer)]
    : (question.options && question.options.indexOf(question.correctAnswer) !== -1 
        ? String.fromCharCode(65 + question.options.indexOf(question.correctAnswer)) 
        : question.correctAnswer);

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
        return 'border-[var(--accent)] bg-white';
      case 'correct':
        return 'border-[var(--border)] bg-[var(--surface-alt)] opacity-60'; // As seen in feedback PNG (pale background)
      case 'incorrect':
        return 'border-red-200 bg-red-50';
      case 'disabled':
        return 'border-[var(--border)] bg-white opacity-40 cursor-not-allowed';
      default:
        return 'border-[var(--border)] bg-white hover:border-[var(--border-strong)] cursor-pointer';
    }
  };

  return (
    <div className="space-y-3">
      {optionsToRender.map((option) => {
        const state = getOptionState(option.label);
        const isSelectedAndCorrect = isAnswered && state === 'correct' && selectedAnswer === option.label;
        const isSelectedAndIncorrect = isAnswered && state === 'incorrect' && selectedAnswer === option.label;
        
        return (
          <button 
            key={option.label}
            onClick={() => !isAnswered && onAnswerChange(option.label)}
            disabled={isAnswered}
            className={`w-full flex items-start gap-4 p-4 rounded-xl border transition-all text-left ${getStateClasses(state)} ${!isAnswered ? 'active:scale-[0.99]' : ''}`}
          >
            <div className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
              isSelectedAndCorrect ? 'bg-white text-[var(--foreground)] border border-[var(--border)]' :
              isSelectedAndIncorrect ? 'bg-white text-red-500 border border-red-200' :
              state === 'correct' ? 'bg-white text-[var(--foreground)] border border-[var(--border)]' :
              'bg-[var(--surface-alt)] text-[var(--text-secondary)] border border-transparent'
            }`}>
              {isSelectedAndCorrect || (isAnswered && state === 'correct') ? <FaCheck className="text-[10px]" /> : option.label}
            </div>
            
            <div className="flex flex-col flex-1">
              <span className={`text-[15px] font-medium leading-relaxed ${state === 'correct' || state === 'disabled' ? 'text-[var(--text-secondary)]' : 'text-[var(--foreground)]'}`}>
                {option.text}
              </span>
              
              {isSelectedAndCorrect && (
                <span className="text-[14px] text-[var(--text-secondary)] mt-1.5 opacity-80">
                  That's the one.
                </span>
              )}
              {isSelectedAndIncorrect && (
                <span className="text-[14px] text-red-600 mt-1.5 opacity-80">
                  Not quite right.
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};