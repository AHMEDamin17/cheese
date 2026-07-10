import React, { useState, useEffect } from 'react';
import { Exercise, Question } from '../../types';

interface FillBlankQuestionProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const FillBlankQuestion: React.FC<FillBlankQuestionProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered,
  isCorrect
}) => {
  const [fillBlankAnswer, setFillBlankAnswer] = useState('');

  useEffect(() => {
    setFillBlankAnswer(selectedAnswer || '');
  }, [selectedAnswer, question.word]);

  const handleFillBlankChange = (value: string) => {
    setFillBlankAnswer(value);
    onAnswerChange(value);
  };

  const getBorderColor = () => {
    if (!isAnswered) return 'border-[var(--border)] focus:border-[var(--accent)] hover:border-[var(--border-strong)]';
    if (isCorrect) return 'border-green-500 bg-green-50';
    return 'border-red-500 bg-red-50';
  };

  return (
    <div className="space-y-6">
      <input
        type="text"
        value={fillBlankAnswer}
        onChange={(e) => handleFillBlankChange(e.target.value)}
        placeholder="Type your answer here..."
        disabled={isAnswered}
        className={`w-full text-center text-xl p-4 rounded-xl border-2 transition-colors focus:outline-none ${getBorderColor()} ${isAnswered ? 'opacity-90' : 'bg-[var(--surface)] text-[var(--foreground)]'}`}
      />
      
      {isAnswered && !isCorrect && (
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
            Correct answer
          </p>
          <p className="text-xl font-serif text-green-600">
            {question.correctAnswer}
          </p>
        </div>
      )}
    </div>
  );
};