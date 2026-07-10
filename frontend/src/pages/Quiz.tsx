import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import { Question, WordList } from '../types';
import { apiService } from '../services/api';
import { QuestionRenderer } from '../components/QuestionRenderer';
import { SessionService } from '../services/sessionService';
import { validateAnswer } from '../utils/answerValidation';
import { Button } from '../components/ui/Button';
import { BackLink } from '../components/ui/BackLink';
import { FaBrain, FaHeart, FaStar, FaLightbulb, FaCheck, FaTimes } from 'react-icons/fa';

export const Quiz = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { state } = useLocation();
  const toast = useToast();
  const hasInitializedRef = useRef(false);
  const isMountedRef = useRef(false);

  const [list, setList] = useState<WordList | null>(state?.list || null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [isAnswered, setIsAnswered] = useState(false);
  const [lives, setLives] = useState(3);
  const [isLoading, setIsLoading] = useState(true);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [sessionService, setSessionService] = useState<SessionService | null>(null);
  const [sessionProgress, setSessionProgress] = useState<any>(null);
  const [gameOver, setGameOver] = useState(false);
  const [quizResults, setQuizResults] = useState<Array<{ wordId: string; correct: boolean }>>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [actualCorrectness, setActualCorrectness] = useState<boolean | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isUpdatingPoints, setIsUpdatingPoints] = useState(false);
  const [quizStarted, setQuizStarted] = useState(false);

  useEffect(() => {
    if (isMountedRef.current) return;
    isMountedRef.current = true;
    (async () => {
      if (!id || hasInitializedRef.current) return;
      try {
        setIsLoading(true);
        let currentList = list;
        if (!currentList) {
          currentList = await apiService.getList(id);
          setList(currentList);
        }
        const response = await apiService.startQuiz(id);
        if (response?.questions && response.total_questions) {
          setQuestions(response.questions);
          setTotalQuestions(response.total_questions);
          const svc = new SessionService(response.questions);
          setSessionService(svc);
          setSessionProgress(svc.getCurrentProgress());
          hasInitializedRef.current = true;
        } else throw new Error('Invalid response');
      } catch {
        toast({ title: 'Failed to prepare quiz', status: 'error', duration: 5000, isClosable: true });
        navigate(`/lists/${id}`);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [id, navigate, toast, list]);

  const updateLearnedPoints = async () => {
    if (!id || quizResults.length === 0) {
      navigate(`/lists/${id}`);
      return;
    }
    setIsUpdatingPoints(true);
    try {
      await apiService.updateLearnedPoints(id, quizResults);
      toast({ title: 'Progress Saved!', status: 'success', duration: 2000, isClosable: true });
    } catch {
      toast({ title: 'Progress Save Failed', status: 'warning', duration: 3000, isClosable: true });
    } finally {
      setIsUpdatingPoints(false);
      navigate(`/lists/${id}`);
    }
  };

  const handleAnswer = async () => {
    if (isValidating || !selectedAnswer) return;
    setIsValidating(true);
    const question = questions[currentQuestion];
    try {
      const isValid = await validateAnswer(selectedAnswer, question, list?.context);
      setActualCorrectness(isValid);
      setIsAnswered(true);
      if (sessionService) {
        sessionService.answerQuestion(selectedAnswer, question, isValid);
        setSessionProgress(sessionService.getCurrentProgress());
        setQuizResults(prev => [...prev, { wordId: question.wordId || question.word, correct: isValid }]);
        if (!isValid) {
          setLives(prev => {
            const newLives = prev - 1;
            if (newLives <= 0) setGameOver(true);
            return newLives;
          });
        }
      }
    } catch {
      // Fallback
      if (sessionService) {
        const fallback = sessionService.answerQuestion(selectedAnswer, question);
        setActualCorrectness(fallback as boolean);
        setIsAnswered(true);
        setSessionProgress(sessionService.getCurrentProgress());
        setQuizResults(prev => [...prev, { wordId: question.wordId || question.word, correct: fallback as boolean }]);
        if (!fallback) {
          setLives(prev => {
            const newLives = prev - 1;
            if (newLives <= 0) setGameOver(true);
            return newLives;
          });
        }
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleNext = () => {
    if (gameOver) {
      setIsCompleted(true);
      sessionService?.completeSession();
      return;
    }
    if (currentQuestion + 1 >= totalQuestions) {
      setIsCompleted(true);
      sessionService?.completeSession();
      return;
    }
    sessionService?.nextQuestion();
    setSessionProgress(sessionService?.getCurrentProgress());
    setCurrentQuestion(p => p + 1);
    setSelectedAnswer('');
    setIsAnswered(false);
    setActualCorrectness(null);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!list || !questions.length) return null;

  if (!quizStarted) {
    return (
      <div className="max-w-[720px] mx-auto pb-20">
        <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>

        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm mx-4 md:mx-0">
          <div className="flex justify-center mb-6">
            <FaBrain className="text-3xl text-[var(--border-strong)]" />
          </div>
          
          <div className="text-center mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] mb-4">
              QUIZ · {list.name.toUpperCase()}
            </p>
            <h1 className="font-serif text-[32px] tracking-tight text-[var(--foreground)] mb-4">
              How well do you know these words?
            </h1>
            <p className="text-[15px] leading-relaxed text-[var(--foreground)] max-w-lg mx-auto">
              You'll get {totalQuestions} questions drawn from this list. You have 3 lives — each wrong answer costs one. Make it to the end and you'll see how you did.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-y border-[var(--border)] py-6 mb-10 text-center">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Questions</span>
              <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{totalQuestions}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Lives</span>
              <span className="font-serif text-[28px] text-[var(--foreground)] leading-none flex items-center justify-center gap-1">
                3 <FaHeart className="text-lg text-[var(--border-strong)] ml-1" />
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Words in list</span>
              <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{list.wordCount || 0}</span>
            </div>
          </div>

          <Button 
            variant="secondary" 
            onClick={() => setQuizStarted(true)} 
            className="w-full !rounded-lg py-3.5 bg-[var(--surface-alt)] font-medium text-[var(--text-secondary)] border-transparent shadow-none"
          >
            <span className="mr-2">✨</span> Start the quiz
          </Button>
        </div>
      </div>
    );
  }

  const question = questions[currentQuestion];
  const qTypeLabel = question.type.replace('_', ' ').toUpperCase();

  if (isCompleted) {
    const score = sessionProgress?.stats?.score || 0;
    return (
      <div className="max-w-[720px] mx-auto pb-20">
        <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm text-center">
          <div className="flex justify-center mb-6">
            {gameOver ? <FaTimes className="text-4xl text-red-500" /> : <FaStar className="text-4xl text-amber-500" />}
          </div>
          <h1 className="font-serif text-[32px] tracking-tight text-[var(--foreground)] mb-2">
            {gameOver ? 'Game Over' : 'Quiz Complete'}
          </h1>
          <p className="text-[15px] text-[var(--text-secondary)] mb-8">
            You scored <strong className="text-[var(--foreground)]">{score} points</strong>.
          </p>
          <div className="flex flex-col gap-3 max-w-sm mx-auto">
            <Button variant="primary" onClick={updateLearnedPoints} disabled={isUpdatingPoints} className="w-full justify-center !rounded-lg py-3">
              {isUpdatingPoints ? 'Saving...' : 'Finish & Save'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[720px] mx-auto pb-20">
      <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>
      
      <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm relative overflow-hidden">
        
        {/* Lives & Progress header - minimalistic */}
        <div className="flex justify-between items-center mb-8 text-[var(--text-secondary)] text-sm">
          <div className="flex items-center gap-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <FaHeart key={i} className={i < lives ? 'text-red-500' : 'text-gray-200'} />
            ))}
          </div>
          <div>{currentQuestion + 1} of {totalQuestions}</div>
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] mb-6">
          {qTypeLabel} · {list.name.toUpperCase()}
        </p>

        <QuestionRenderer
          question={question}
          selectedAnswer={selectedAnswer}
          onAnswerChange={setSelectedAnswer}
          isAnswered={isAnswered}
          isCorrect={actualCorrectness}
        />

        <div className="mt-8 flex justify-end gap-3">
          {!isAnswered ? (
            <Button 
              variant="secondary" 
              onClick={handleAnswer}
              disabled={!selectedAnswer || isValidating}
              className="!rounded-lg px-8 py-2.5 bg-[var(--surface-alt)] font-medium text-[var(--text-secondary)] border-transparent shadow-none"
            >
              {isValidating ? 'Checking...' : 'Submit'} <span className="ml-1">→</span>
            </Button>
          ) : (
            <Button 
              variant="secondary" 
              onClick={handleNext}
              className="!rounded-lg px-8 py-2.5 bg-[var(--surface-alt)] font-medium text-[var(--foreground)] border-transparent shadow-none"
            >
              Next <span className="ml-1">→</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
