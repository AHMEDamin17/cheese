import React, { useState, useEffect, useMemo } from 'react';
import { Exercise, Question } from '../../types';

interface MatchingQuestionProps {
  question: Exercise | Question;
  selectedAnswer: string;
  onAnswerChange: (answer: string) => void;
  isAnswered: boolean;
  isCorrect?: boolean | null;
}

export const MatchingQuestion: React.FC<MatchingQuestionProps> = ({
  question,
  selectedAnswer,
  onAnswerChange,
  isAnswered
}) => {
  const [matchingAnswers, setMatchingAnswers] = useState<Record<string, string>>({});
  const [selectedWord, setSelectedWord] = useState<string | null>(null);

  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const cleanText = (text: string): string => {
    return text
      .replace(/^[A-Za-z]\.\s*/, '')
      .replace(/^[0-9]+\.\s*/, '')
      .replace(/^\([A-Za-z]\)\s*/, '')
      .replace(/^\([0-9]+\)\s*/, '')
      .replace(/^[A-Za-z]\)\s*/, '')
      .replace(/^[0-9]+\)\s*/, '')
      .trim();
  };

  const { shuffledWords, shuffledDefinitions } = useMemo(() => {
    if (!question.pairs || question.pairs.length === 0) {
      return { shuffledWords: [], shuffledDefinitions: [] };
    }
    
    const words = question.pairs.map(p => cleanText(p.word));
    const definitions = question.pairs.map(p => cleanText(p.definition));
    
    return {
      shuffledWords: shuffleArray(words),
      shuffledDefinitions: shuffleArray(definitions)
    };
  }, [question.pairs]);

  useEffect(() => {
    setSelectedWord(null);
    if (!selectedAnswer) {
      setMatchingAnswers({});
    } else {
      const answers = selectedAnswer.split('|').reduce((acc, pair) => {
        const colonIdx = pair.indexOf(':');
        if (colonIdx > -1) {
          const word = pair.substring(0, colonIdx);
          const definition = pair.substring(colonIdx + 1);
          if (word && definition) acc[word] = definition;
        }
        return acc;
      }, {} as Record<string, string>);
      setMatchingAnswers(answers);
    }
  }, [selectedAnswer, question.word]);

  const handleMatchingChange = (word: string, definition: string) => {
    const newAnswers = { ...matchingAnswers };
    
    Object.keys(newAnswers).forEach(key => {
      if (newAnswers[key] === definition) {
        delete newAnswers[key];
      }
    });
    
    newAnswers[word] = definition;
    setMatchingAnswers(newAnswers);
    
    const answerString = Object.entries(newAnswers)
      .map(([w, d]) => `${w}:${d}`)
      .join('|');
    onAnswerChange(answerString);
  };

  if (!question.pairs || question.pairs.length === 0) {
    return <p>No matching pairs available</p>;
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-lg text-[var(--foreground)] font-medium mb-1">Match each word with its definition:</p>
        <p className="text-sm text-[var(--text-secondary)]">Step 1: Click a word. Step 2: Click its matching definition.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p className="font-bold mb-3 text-[var(--accent)] uppercase tracking-wider text-sm">Words</p>
          <div className="space-y-2">
            {shuffledWords.map((word) => {
              const isSelected = selectedWord === word;
              const isMatched = matchingAnswers[word];
              
              let btnClass = "w-full p-4 rounded-xl border-2 transition-all text-center text-lg font-serif font-medium ";
              
              if (isMatched) {
                btnClass += "bg-green-500 border-green-600 text-white cursor-default";
              } else if (isSelected) {
                btnClass += "bg-[var(--accent)] border-[var(--accent)] text-white shadow-md";
              } else {
                btnClass += "bg-[var(--surface)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] cursor-pointer";
              }
              
              if (isAnswered && !isMatched) {
                btnClass += " opacity-50 cursor-not-allowed hover:border-[var(--border)]";
              }

              return (
                <button
                  key={word}
                  className={btnClass}
                  onClick={() => {
                    if (!isAnswered && !isMatched) {
                      setSelectedWord(isSelected ? null : word);
                    }
                  }}
                  disabled={isAnswered || !!isMatched}
                >
                  {word}
                  {isMatched && " ✓"}
                </button>
              );
            })}
          </div>
        </div>
        
        <div>
          <p className="font-bold mb-3 text-green-600 uppercase tracking-wider text-sm">Definitions</p>
          <div className="space-y-2">
            {shuffledDefinitions.map((definition) => {
              const isMatched = Object.values(matchingAnswers).includes(definition);
              const matchedWord = Object.keys(matchingAnswers).find(key => matchingAnswers[key] === definition);
              
              let btnClass = "w-full p-4 rounded-xl border-2 transition-all text-left text-sm ";
              
              if (isMatched) {
                btnClass += "bg-green-50 border-green-200 text-green-800 cursor-default";
              } else {
                btnClass += "bg-[var(--surface-alt)] border-[var(--border)] text-[var(--text-secondary)] ";
                if (selectedWord && !isAnswered) {
                  btnClass += "hover:border-green-400 hover:bg-green-50 cursor-pointer";
                } else {
                  btnClass += "cursor-not-allowed";
                }
              }

              return (
                <button
                  key={definition}
                  className={btnClass}
                  onClick={() => {
                    if (selectedWord && !isAnswered && !isMatched) {
                      handleMatchingChange(selectedWord, definition);
                      setSelectedWord(null);
                    }
                  }}
                  disabled={isAnswered || isMatched || !selectedWord}
                >
                  <div className="flex flex-col gap-1">
                    <span>{definition}</span>
                    {isMatched && matchedWord && (
                      <span className="text-xs font-bold text-green-600">
                        ✓ Matched with: {matchedWord}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      
      {selectedWord && (
        <div className="p-4 bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] rounded-xl text-center font-medium shadow-sm">
          Selected: <strong className="font-serif">{selectedWord}</strong> - Now click its definition →
        </div>
      )}
      
      {isAnswered && (
        <div className="mt-6 p-6 bg-[var(--surface-alt)] border border-[var(--border)] rounded-xl">
          <p className="font-bold mb-3 text-[var(--text-secondary)] uppercase tracking-wider text-sm">Correct matches</p>
          <div className="space-y-2">
            {question.pairs?.map((pair, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2 sm:gap-4 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-sm">
                <span className="font-bold font-serif text-[var(--foreground)] sm:w-1/3 shrink-0">{pair.word}</span>
                <span className="text-[var(--text-secondary)] hidden sm:inline">→</span>
                <span className="text-[var(--text-secondary)]">{pair.definition}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};