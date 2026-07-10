import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import { Exercise, WordList } from '../types';
import { apiService } from '../services/api';
import { QuestionRenderer } from '../components/QuestionRenderer';
import { SessionService } from '../services/sessionService';
import { validateAnswer } from '../utils/answerValidation';
import { Button } from '../components/ui/Button';
import { BackLink } from '../components/ui/BackLink';
import { FaGraduationCap, FaStar, FaFire, FaTimes } from 'react-icons/fa';

export const Learn = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { state } = useLocation();
  const toast = useToast();
  const hasInitRef = useRef(false);
  const isMountRef = useRef(false);

  const [list, setList] = useState<WordList | null>(state?.list || null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [currentExercise, setCurrentExercise] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [isAnswered, setIsAnswered] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const [sessionService, setSessionService] = useState<SessionService | null>(null);
  const [sessionProgress, setSessionProgress] = useState<any>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [actualCorrect, setActualCorrect] = useState<boolean | null>(null);
  const [learnStarted, setLearnStarted] = useState(false);

  useEffect(() => {
    if (isMountRef.current) return;
    isMountRef.current = true;
    (async () => {
      if (!id || hasInitRef.current) return;
      try {
        setIsLoading(true);
        let currentList = list;
        if (!currentList) {
          currentList = await apiService.getList(id);
          setList(currentList);
        }
        const response = await apiService.startLearning(id);
        if (response?.exercises) {
          setExercises(response.exercises);
          const svc = new SessionService(response.exercises);
          setSessionService(svc);
          setSessionProgress(svc.getCurrentProgress());
          hasInitRef.current = true;
        } else throw new Error('Invalid response');
      } catch {
        toast({ title: 'Failed to prepare session', status: 'error', duration: 5000, isClosable: true });
        navigate(`/lists/${id}`);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [id, navigate, toast, list]);

  const handleAnswer = async () => {
    if (isValidating || !selectedAnswer) return;
    setIsValidating(true);
    const exercise = exercises[currentExercise];
    try {
      const isValid = await validateAnswer(selectedAnswer, exercise, list?.context);
      setActualCorrect(isValid);
      setIsAnswered(true);
      if (sessionService) {
        sessionService.answerQuestion(selectedAnswer, exercise, isValid);
        setSessionProgress(sessionService.getCurrentProgress());
      }
    } catch {
      const fallback = selectedAnswer === exercise.correctAnswer;
      setActualCorrect(fallback);
      setIsAnswered(true);
      if (sessionService) {
        sessionService.answerQuestion(selectedAnswer, exercise, fallback);
        setSessionProgress(sessionService.getCurrentProgress());
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleNext = async () => {
    if (currentExercise === exercises.length - 1) {
      setIsCompleted(true);
      sessionService?.completeSession();
      return;
    }
    sessionService?.nextQuestion();
    setSessionProgress(sessionService?.getCurrentProgress());
    setCurrentExercise(p => p + 1);
    setSelectedAnswer('');
    setIsAnswered(false);
    setActualCorrect(null);
  };

  const loadMore = async () => {
    if (!id || !exercises.length) return;
    setIsLoading(true);
    try {
      const res = await apiService.getExercises(id);
      if (res?.exercises?.length > 0) {
        const merged = [...exercises, ...res.exercises];
        setExercises(merged);
        const svc = new SessionService(merged);
        setSessionService(svc);
        setCurrentExercise(exercises.length);
        setSelectedAnswer('');
        setIsAnswered(false);
        setIsCompleted(false);
      }
    } catch {
      toast({ title: 'Error loading more', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <div className="w-8 h-8 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!list || !exercises.length) return null;

  if (!learnStarted) {
    return (
      <div className="max-w-[720px] mx-auto pb-20">
        <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>

        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm mx-4 md:mx-0">
          <div className="flex justify-center mb-6">
            <FaGraduationCap className="text-3xl text-[var(--border-strong)]" />
          </div>
          
          <div className="text-center mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] mb-4">
              LEARN · {list.name.toUpperCase()}
            </p>
            <h1 className="font-serif text-[32px] tracking-tight text-[var(--foreground)] mb-4">
              Ready to learn new words?
            </h1>
            <p className="text-[15px] leading-relaxed text-[var(--foreground)] max-w-lg mx-auto">
              You'll get a series of exercises to help you master these words. Take your time, use hints if you need them, and learn at your own pace.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-[var(--border)] py-6 mb-10 text-center max-w-md mx-auto">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Exercises</span>
              <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{exercises.length}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Words in list</span>
              <span className="font-serif text-[28px] text-[var(--foreground)] leading-none">{list.wordCount || 0}</span>
            </div>
          </div>

          <Button 
            variant="secondary" 
            onClick={() => setLearnStarted(true)} 
            className="w-full !rounded-lg py-3.5 bg-[var(--surface-alt)] font-medium text-[var(--text-secondary)] border-transparent shadow-none"
          >
            <span className="mr-2">📚</span> Start learning
          </Button>
        </div>
      </div>
    );
  }

  const exercise = exercises[currentExercise];
  const qTypeLabel = exercise.type.replace('_', ' ').toUpperCase();

  if (isCompleted) {
    const score = sessionProgress?.stats?.score || 0;
    return (
      <div className="max-w-[720px] mx-auto pb-20">
        <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm text-center">
          <div className="flex justify-center mb-6">
            <FaStar className="text-4xl text-amber-500" />
          </div>
          <h1 className="font-serif text-[32px] tracking-tight text-[var(--foreground)] mb-2">
            Session Complete
          </h1>
          <p className="text-[15px] text-[var(--text-secondary)] mb-8">
            You scored <strong className="text-[var(--foreground)]">{score} points</strong>. Great work on this learning session.
          </p>
          <div className="flex flex-col gap-3 max-w-sm mx-auto">
            <Button variant="secondary" onClick={loadMore} disabled={isLoading} className="w-full justify-center !rounded-lg py-3">
              {isLoading ? 'Loading...' : 'Continue Learning'}
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/lists/${id}`)} className="w-full justify-center !rounded-lg py-3 bg-white text-[var(--text-secondary)]">
              Back to List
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
        
        {/* Progress header */}
        <div className="flex justify-between items-center mb-8 text-[var(--text-secondary)] text-sm">
          <div className="flex items-center gap-2">
            {sessionProgress?.stats?.streak > 0 && (
              <span className="flex items-center gap-1 text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full font-bold text-xs">
                <FaFire className="text-[10px]" /> {sessionProgress.stats.streak}
              </span>
            )}
          </div>
          <div>{currentExercise + 1} of {exercises.length}</div>
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--foreground)] mb-6">
          {qTypeLabel} · {list.name.toUpperCase()}
        </p>

        <QuestionRenderer
          question={exercise}
          selectedAnswer={selectedAnswer}
          onAnswerChange={setSelectedAnswer}
          isAnswered={isAnswered}
          isCorrect={actualCorrect}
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
