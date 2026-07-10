import React, { useState, useEffect } from 'react';
import { Exercise, Question } from '../types';
import { 
  MultipleChoiceQuestion,
  FillBlankQuestion,
  TrueFalseQuestion,
  SentenceCompletionQuestion,
  MatchingQuestion
} from './questions';
import { FaLightbulb } from 'react-icons/fa';

interface QuestionRendererProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered,
  isCorrect
}) => {
  const [showHint, setShowHint] = useState(false);
  
  useEffect(() => {
    setShowHint(false);
  }, [question.word, question.question]);

  const renderQuestionComponent = () => {
    switch (question.type) {
      case 'multiple_choice':
        return (
          <MultipleChoiceQuestion
            question={question}
            selectedAnswer={selectedAnswer}
            onAnswerChange={onAnswerChange}
            isAnswered={isAnswered}
            isCorrect={isCorrect}
          />
        );
      case 'fill_blank':
        return (
          <FillBlankQuestion
            question={question}
            selectedAnswer={selectedAnswer}
            onAnswerChange={onAnswerChange}
            isAnswered={isAnswered}
            isCorrect={isCorrect}
          />
        );
      case 'true_false':
        return (
          <TrueFalseQuestion
            question={question}
            selectedAnswer={selectedAnswer}
            onAnswerChange={onAnswerChange}
            isAnswered={isAnswered}
            isCorrect={isCorrect}
          />
        );
      case 'sentence_completion':
        return (
          <SentenceCompletionQuestion
            question={question}
            selectedAnswer={selectedAnswer}
            onAnswerChange={onAnswerChange}
            isAnswered={isAnswered}
            isCorrect={isCorrect}
          />
        );
      case 'matching':
        return (
          <MatchingQuestion
            question={question}
            selectedAnswer={selectedAnswer}
            onAnswerChange={onAnswerChange}
            isAnswered={isAnswered}
            isCorrect={isCorrect}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-10">
      <div className="text-center">
        <h2 className="text-[28px] md:text-[34px] font-serif tracking-tight text-[var(--foreground)] leading-tight mb-4">
          {question.question}
        </h2>
        
        {question.hint && !isAnswered && (
          <button
            onClick={() => setShowHint(!showHint)}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] bg-white border border-[var(--border)] rounded-full shadow-sm transition-colors"
          >
            <FaLightbulb className="text-[var(--text-muted)] text-[11px]" />
            {showHint ? 'Hide hint' : 'Show a hint'}
          </button>
        )}
        
        {question.hint && !isAnswered && showHint && (
          <div className="mt-4 max-w-sm mx-auto p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-xl text-[var(--foreground)] text-[14px]">
            {question.hint}
          </div>
        )}
      </div>

      <div className="max-w-2xl mx-auto">
        {renderQuestionComponent()}
      </div>

      {question.feedback && isAnswered && isCorrect && (
        <div className="p-4 bg-[var(--surface-alt)] border border-[var(--border)] rounded-xl text-[var(--foreground)] text-sm max-w-2xl mx-auto">
          {question.feedback}
        </div>
      )}
    </div>
  );
};