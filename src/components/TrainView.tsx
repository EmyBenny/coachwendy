import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Dumbbell,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  NUTRITION_LESSONS,
  TRAINING_SESSIONS,
  TRAINING_STUDIO_BANNER,
} from '../data/coachingPlans';
import { DailyLog, GoalTrack, TrainingSession } from '../types/coach';

interface TrainViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  selectedDateId: string;
  dailyLog: DailyLog;
  liveHeartRate: number | null;
  onCompleteWorkout: (session: TrainingSession) => Promise<void>;
}

export const TrainView: React.FC<TrainViewProps> = ({
  isSignedIn,
  onSignIn,
  dailyLog,
  liveHeartRate,
  onCompleteWorkout,
}) => {
  const [trackFilter, setTrackFilter] = useState<'all' | GoalTrack>('all');
  const [activeSession, setActiveSession] = useState<TrainingSession | null>(null);
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [completedToast, setCompletedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSession || !isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        const currentEx = activeSession.exercises[exerciseIdx];
        if (phase === 'work' && currentEx.restSeconds > 0) {
          setPhase('rest');
          return currentEx.restSeconds;
        }
        const nextIdx = exerciseIdx + 1;
        if (nextIdx < activeSession.exercises.length) {
          setExerciseIdx(nextIdx);
          setPhase('work');
          return activeSession.exercises[nextIdx].durationSeconds;
        }
        setIsRunning(false);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession, exerciseIdx, isRunning, phase]);

  const startSession = (session: TrainingSession) => {
    setActiveSession(session);
    setExerciseIdx(0);
    setPhase('work');
    setSecondsLeft(session.exercises[0]?.durationSeconds ?? 45);
    setIsRunning(true);
  };

  const handleFinishSession = async () => {
    if (!activeSession) return;
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const title = activeSession.title;
    await onCompleteWorkout(activeSession);
    setActiveSession(null);
    setIsRunning(false);
    setCompletedToast(`Logged "${title}" to Today's Progress.`);
    window.setTimeout(() => setCompletedToast(null), 3000);
  };

  const filteredSessions = TRAINING_SESSIONS.filter(
    (s) => trackFilter === 'all' || s.track === trackFilter
  );

  return (
    <div className="space-y-6">
      {/* Studio Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-[#DCE4F2] bg-[#0B1F3A]">
        <div className="aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden">
          <img
            src={TRAINING_STUDIO_BANNER}
            alt="Coach Wendy minimalist navy training studio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A] via-[#0B1F3A]/55 to-transparent" />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white text-balance">
              Weight Loss, Keep Fit &amp; Preventive Movement
            </h2>
            <p className="text-sm text-[#CBD5E1]">
              Structured offline-ready workouts and foundational nutrition habits designed by Coach Wendy.
            </p>
          </div>
          {liveHeartRate && (
            <div className="flex items-center gap-2 text-sm font-mono-num text-[#93C5FD] shrink-0">
              <HeartPulse className="w-4 h-4" />
              <span>Live BLE: {liveHeartRate} bpm</span>
            </div>
          )}
        </div>
      </section>

      {completedToast && (
        <div className="rounded-xl bg-[#EBF1FA] border border-[#C6D6EE] px-4 py-3 text-sm text-[#0B1F3A] font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          <span>{completedToast}</span>
        </div>
      )}

      {/* Track Filter */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DCE4F2] w-fit max-w-full overflow-x-auto">
        {(
          [
            { id: 'all', label: 'All Training' },
            { id: 'weight-loss', label: 'Weight Loss' },
            { id: 'keep-fit', label: 'Keep Fit' },
            { id: 'healthy-eating', label: 'Recovery & Habits' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTrackFilter(tab.id)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              trackFilter === tab.id
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Training Sessions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {filteredSessions.map((session) => {
          const alreadyDoneToday = dailyLog.completedWorkouts.includes(session.title);
          return (
            <article
              key={session.id}
              className="cw-card rounded-2xl p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#4A5F7D]">
                  <span className="capitalize font-medium text-[#1D4ED8]">
                    {session.track.replace('-', ' ')}
                  </span>
                  <span className="font-mono-num">
                    {session.durationMinutes} min · {session.estimatedKcal} kcal
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                  {session.title}
                </h3>
                <p className="text-sm text-[#4A5F7D] leading-relaxed">{session.focus}</p>
                <div className="pt-2 border-t border-[#DCE4F2] space-y-1.5">
                  {session.exercises.slice(0, 4).map((ex) => (
                    <div
                      key={ex.name}
                      className="flex items-center justify-between text-xs text-[#4A5F7D]"
                    >
                      <span className="truncate pr-2">{ex.name}</span>
                      <span className="font-mono-num font-medium text-[#0B1F3A] shrink-0">
                        {ex.durationSeconds}s
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startSession(session)}
                className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Dumbbell className="w-4 h-4" />
                {alreadyDoneToday ? 'Train Again' : 'Start Guided Session'}
              </button>
            </article>
          );
        })}
      </div>

      {/* Healthy Eating Core Lessons */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
            Eating Healthy · Coach Wendy Playbook
          </h3>
          <span className="text-xs text-[#4A5F7D]">Offline Reference</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {NUTRITION_LESSONS.map((lesson) => (
            <div key={lesson.id} className="cw-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#4A5F7D]">
                <span>Nutrition Guide</span>
                <span className="font-mono-num">{lesson.readMinutes} min read</span>
              </div>
              <h4 className="font-display text-base font-semibold text-[#0B1F3A]">
                {lesson.title}
              </h4>
              <p className="text-sm text-[#1D4ED8] font-medium leading-relaxed">
                {lesson.keyTakeaway}
              </p>
              <ul className="space-y-1.5 text-xs text-[#4A5F7D] leading-relaxed">
                {lesson.steps.map((step) => (
                  <li key={step}>· {step}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Guided Workout Player Modal (Navy Anchor) */}
      {activeSession && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl cw-navy-panel border border-white/15 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#93C5FD]">
                  Exercise {exerciseIdx + 1} of {activeSession.exercises.length} ·{' '}
                  {phase === 'work' ? 'Work' : 'Rest'}
                </div>
                <h3 className="font-display text-lg font-semibold text-white">
                  {activeSession.exercises[exerciseIdx]?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsRunning(false);
                  setActiveSession(null);
                }}
                aria-label="Close workout player"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#CBD5E1] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#081529] border border-white/15 p-6 text-center space-y-2">
              <div className="font-mono-num text-5xl font-bold text-white">
                00:{String(secondsLeft).padStart(2, '0')}
              </div>
              <p className="text-sm text-[#CBD5E1]">
                {activeSession.exercises[exerciseIdx]?.cue}
              </p>
              {liveHeartRate && (
                <div className="pt-2 text-xs font-mono-num text-[#93C5FD] inline-flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4" />
                  {liveHeartRate} bpm live
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className="flex-1 min-h-[48px] rounded-xl border border-white/25 hover:bg-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2"
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isRunning ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('work');
                  setSecondsLeft(activeSession.exercises[exerciseIdx]?.durationSeconds ?? 45);
                }}
                aria-label="Reset current exercise timer"
                className="min-h-[48px] min-w-[48px] rounded-xl border border-white/25 hover:bg-white/10 flex items-center justify-center text-[#CBD5E1]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleFinishSession}
              className="w-full min-h-[48px] rounded-xl bg-white hover:bg-[#EBF1FA] text-[#0B1F3A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
              Complete &amp; Log Workout ({activeSession.estimatedKcal} kcal)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
