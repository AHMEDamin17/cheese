import React from 'react';
import { Exercise, Question } from '../../types';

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
  isAnswered
}) => {
  const optionsToRender = question.options && question.optionLabels
    ? question.options.map((option, index) => ({
        label: question.optionLabels![index],
        text: option
      }))
    : [
        { label: 'A', text: 'True' },
        { label: 'B', text: 'False' }
      ];

  const getOptionState = (label: string) => {
    if (!isAnswered) {
      return selectedAnswer === label ? 'selected' : 'default';
    }
    
    let correctLabel = question.correctAnswer;
    if (question.options && question.optionLabels) {
      correctLabel = question.optionLabels[question.options.indexOf(question.correctAnswer)];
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
              name="tfq"
              value={option.label}
              checked={selectedAnswer === option.label}
              onChange={() => !isAnswered && onAnswerChange(option.label)}
              disabled={isAnswered}
              className="mt-1 w-5 h-5 text-[var(--accent)] border-[var(--border)] focus:ring-[var(--accent)] cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="flex-1 text-[var(--foreground)] text-xl font-bold uppercase tracking-wider">
              <span className="font-serif mr-2">{option.label}.</span>
              {option.text}
            </div>
          </label>
        );
      })}
    </div>
  );
};