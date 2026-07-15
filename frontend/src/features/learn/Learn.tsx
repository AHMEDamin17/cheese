import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import { Exercise, WordList } from '../../types';
import { apiService } from '../../services/api';
import { QuestionRenderer } from '../../components/QuestionRenderer';
import { SessionService } from '../../services/sessionService';
import { validateAnswer } from '../../utils/answerValidation';
import { Button } from '../../components/ui/Button';
import { BackLink } from '../../components/ui/BackLink';
import { useSafeAsync } from '../../hooks/useSafeAsync';
import { FaGraduationCap, FaStar, FaFire } from 'react-icons/fa';

const AIGeneratingOverlay: React.FC<{ message: string }> = ({ message }) => (
  <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
    <div className="flex flex-col items-center gap-4 p-10 rounded-2xl bg-white shadow-2xl border border-[var(--border)]">
      <div className="w-10 h-10 border-4 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
      <p className="text-[15px] font-medium text-[var(--foreground)]">{message}</p>
      <p className="text-[13px] text-[var(--text-muted)]">Please wait…</p>
    </div>
  </div>
);

import React from 'react';

export const Learn = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { state } = useLocation();
  const toast = useToast();
  const { run, isMounted } = useSafeAsync();
  const hasInitRef = useRef(false);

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
  const [learnResults, setLearnResults] = useState<Array<{ wordId: string; word: string; correct: boolean }>>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [isUpdatingPoints, setIsUpdatingPoints] = useState(false);

  useEffect(() => {
    if (hasInitRef.current || !id) return;
    hasInitRef.current = true;

    run(async () => {
      setIsLoading(true);
      try {
        let currentList = list;
        if (!currentList) {
          currentList = await apiService.getList(id);
          if (isMounted()) setList(currentList);
        }
        const response = await apiService.startLearning(id);
        if (response?.exercises) {
          if (isMounted()) {
            setExercises(response.exercises);
            const svc = new SessionService(response.exercises);
            setSessionService(svc);
            setSessionProgress(svc.getCurrentProgress());
          }
        } else {
          throw new Error('Invalid response');
        }
      } catch (err: any) {
        if (isMounted()) {
          toast({ title: 'Failed to prepare session', status: 'error', duration: 5000, isClosable: true });
          navigate(`/lists/${id}`);
        }
      } finally {
        if (isMounted()) setIsLoading(false);
      }
    });
  }, [id]); // eslint-disable-line

  const handleAnswer = async () => {
    if (isValidating || !selectedAnswer) return;
    setIsValidating(true);
    const exercise = exercises[currentExercise];
    try {
      const isValid = await validateAnswer(selectedAnswer, exercise, list?.context);
      if (!isMounted()) return;
      setActualCorrect(isValid);
      setIsAnswered(true);
      if (sessionService) {
        sessionService.answerQuestion(selectedAnswer, exercise, isValid);
        setSessionProgress(sessionService.getCurrentProgress());
      }
      setLearnResults(prev => [...prev, { wordId: exercise.wordId || exercise.word, word: exercise.word, correct: isValid }]);
    } catch {
      if (!isMounted()) return;
      const fallback = selectedAnswer === exercise.correctAnswer;
      setActualCorrect(fallback);
      setIsAnswered(true);
      if (sessionService) {
        sessionService.answerQuestion(selectedAnswer, exercise, fallback);
        setSessionProgress(sessionService.getCurrentProgress());
      }
      setLearnResults(prev => [...prev, { wordId: exercise.wordId || exercise.word, word: exercise.word, correct: fallback }]);
    } finally {
      if (isMounted()) setIsValidating(false);
    }
  };

  const handleNext = () => {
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
      if (!isMounted()) return;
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
      if (isMounted()) toast({ title: 'Error loading more', status: 'error', duration: 3000, isClosable: true });
    } finally {
      if (isMounted()) setIsLoading(false);
    }
  };

  const saveProgress = async () => {
    if (!id || learnResults.length === 0) return;
    setIsUpdatingPoints(true);
    try {
      const score = sessionProgress?.stats?.score || 0;
      await apiService.updateLearnedPoints(id, learnResults, score);
      if (isMounted()) toast({ title: 'Progress Saved!', status: 'success', duration: 2000, isClosable: true });
    } catch {
      if (isMounted()) toast({ title: 'Progress Save Failed', status: 'warning', duration: 3000, isClosable: true });
    } finally {
      if (isMounted()) setIsUpdatingPoints(false);
    }
  };

  // Full-screen overlay while initial exercises are being generated
  if (isLoading) {
    return <AIGeneratingOverlay message="Generating your learning exercises…" />;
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
            onClick={() => {
              setLearnStarted(true);
              setStartTime(new Date());
            }} 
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
    const accuracy = Math.round((learnResults.filter(r => r.correct).length / Math.max(1, learnResults.length)) * 100);
    const durationMins = startTime ? Math.max(1, Math.round((new Date().getTime() - startTime.getTime()) / 60000)) : 1;

    return (
      <div className="max-w-[720px] mx-auto pb-20">
        {(isUpdatingPoints || isLoading) && <AIGeneratingOverlay message={isUpdatingPoints ? 'Saving your progress…' : 'Loading more exercises…'} />}
        <BackLink to={`/lists/${list.id}`} className="mb-12 justify-center w-full md:justify-start">{list.name}</BackLink>
        <div className="border border-[var(--border)] rounded-[12px] bg-white p-7 md:p-10 shadow-sm text-center">
          <div className="flex justify-center mb-6">
            <FaStar className="text-6xl text-amber-500 drop-shadow-md animate-bounce" />
          </div>
          <h1 className="font-serif text-[36px] tracking-tight text-[var(--foreground)] mb-2">
            Session Complete!
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] mb-8">
            You've successfully completed this learning session. Here's how you did:
          </p>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-[var(--surface-alt)] p-4 rounded-xl border border-[var(--border)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Total Score</p>
              <p className="font-serif text-[28px] text-[var(--accent)]">{score}</p>
            </div>
            <div className="bg-[var(--surface-alt)] p-4 rounded-xl border border-[var(--border)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Accuracy</p>
              <p className="font-serif text-[28px] text-[var(--foreground)]">{accuracy}%</p>
            </div>
            <div className="bg-[var(--surface-alt)] p-4 rounded-xl border border-[var(--border)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Max Streak</p>
              <p className="font-serif text-[28px] text-orange-500">{sessionProgress?.stats?.maxStreak || 0}</p>
            </div>
            <div className="bg-[var(--surface-alt)] p-4 rounded-xl border border-[var(--border)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Time</p>
              <p className="font-serif text-[28px] text-[var(--foreground)]">{durationMins}m</p>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="font-bold text-left mb-4 text-[var(--foreground)] uppercase tracking-wider text-sm">Words Reviewed</h3>
            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-2 text-left">
              {learnResults.map((res, i) => (
                <div key={i} className="flex justify-between items-center p-3 border border-[var(--border)] rounded-lg bg-[var(--surface)]">
                  <span className="font-serif font-medium text-lg">{res.word}</span>
                  <span className={`text-sm font-bold ${res.correct ? 'text-green-600' : 'text-red-500'}`}>
                    {res.correct ? '+10 mastery' : '-5 mastery'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 max-w-sm mx-auto">
            <Button variant="primary" onClick={async () => {
              await saveProgress();
              navigate(`/lists/${id}`);
            }} disabled={isUpdatingPoints} className="w-full justify-center !rounded-lg py-3">
              {isUpdatingPoints ? 'Saving Progress...' : 'Finish & Save'}
            </Button>
            <Button variant="secondary" onClick={async () => {
              await saveProgress();
              setLearnResults([]);
              setStartTime(new Date());
              loadMore();
            }} disabled={isLoading || isUpdatingPoints} className="w-full justify-center !rounded-lg py-3 bg-white text-[var(--text-secondary)]">
              {isLoading ? 'Loading...' : 'Save & Continue Learning'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[720px] mx-auto pb-20">
      {isValidating && <AIGeneratingOverlay message="Checking your answer…" />}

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
