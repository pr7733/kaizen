import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { deleteStudySession, logStudySession } from '../../lib/firestoreService';
import { formatReadableDate } from '../../lib/kaizenMath';
import { cn, formatMinutes } from '../../lib/utils';
import type { SessionType } from '../../types/kaizen';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
  Textarea,
} from '../ui/Primitives';

type TimerPreset = 'focus25' | 'short5' | 'long15' | 'custom';

const PRESET_MINUTES: Record<Exclude<TimerPreset, 'custom'>, number> = {
  focus25: 25,
  short5: 5,
  long15: 15,
};

export function FocusTimerView() {
  const {
    user,
    subjects,
    topics,
    tasks,
    sessions,
    focusPreset,
    clearFocusPreset,
    notifyXp,
    todayKey,
  } = useKaizen();

  const [preset, setPreset] = useState<TimerPreset>('focus25');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [topicId, setTopicId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [sessionType, setSessionType] = useState<'Focus' | 'Coding' | 'Revision'>('Focus');
  const [notes, setNotes] = useState('');

  // Confirmation modal when session finishes (or user finishes early)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingMinutes, setPendingMinutes] = useState(25);
  const [saving, setSaving] = useState(false);

  const startedAtRef = useRef<number | null>(null);
  const initialTotalSeconds = useMemo(() => {
    if (preset === 'custom') {
      const m = Math.max(1, Math.min(180, Number(customMinutes) || 25));
      return m * 60;
    }
    return PRESET_MINUTES[preset] * 60;
  }, [preset, customMinutes]);

  // Apply launched preset from Dashboard/Tasks
  useEffect(() => {
    if (focusPreset) {
      if (focusPreset.subjectId) setSubjectId(focusPreset.subjectId);
      setTopicId(focusPreset.topicId || '');
      setTaskId(focusPreset.taskId || '');
      setSessionType(focusPreset.mode);
      clearFocusPreset();
    } else if (!subjectId && subjects[0]) {
      setSubjectId(subjects[0].id);
    }
  }, [focusPreset, clearFocusPreset, subjects, subjectId]);

  // Reset timer when preset changes while not running
  const selectPreset = (next: TimerPreset) => {
    setIsRunning(false);
    setPreset(next);
    const mins =
      next === 'custom'
        ? Math.max(1, Math.min(180, Number(customMinutes) || 25))
        : PRESET_MINUTES[next];
    setSecondsLeft(mins * 60);
    startedAtRef.current = null;
  };

  // Accurate ticking interval
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          const completedMins = Math.round(initialTotalSeconds / 60);
          if (preset !== 'short5' && preset !== 'long15') {
            setPendingMinutes(Math.max(1, completedMins));
            setConfirmOpen(true);
          } else {
            toast.success('Break complete! Ready for the next focus block.');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, initialTotalSeconds, preset]);

  const handleToggleRun = () => {
    if (secondsLeft === 0) {
      setSecondsLeft(initialTotalSeconds);
    }
    if (!isRunning && !startedAtRef.current) {
      startedAtRef.current = Date.now();
    }
    setIsRunning((r) => !r);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(initialTotalSeconds);
    startedAtRef.current = null;
  };

  const handleFinishEarly = () => {
    setIsRunning(false);
    const elapsedSec = Math.max(60, initialTotalSeconds - secondsLeft);
    const elapsedMins = Math.max(1, Math.round(elapsedSec / 60));
    setPendingMinutes(elapsedMins);
    setConfirmOpen(true);
  };

  const handleConfirmSession = async (confirmed: boolean) => {
    if (!user || !subjectId) {
      setConfirmOpen(false);
      return;
    }
    setSaving(true);
    try {
      const linkedTask = tasks.find((t) => t.id === taskId);
      const res = await logStudySession(
        user.uid,
        {
          subjectId,
          topicId,
          taskId,
          sessionType: sessionType as SessionType,
          durationMinutes: pendingMinutes,
          sessionDate: todayKey,
          confirmed,
          notes,
        },
        linkedTask?.actualMinutes
      );

      if (confirmed) {
        toast.success(`Logged ${pendingMinutes}m confirmed session`);
        if (res.xpAwarded) {
          notifyXp(res.xpAmount, `${sessionType} session confirmed`);
        }
      } else {
        toast.info('Session recorded as unconfirmed (excluded from study hours).');
      }
      setNotes('');
      setSecondsLeft(initialTotalSeconds);
      startedAtRef.current = null;
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progressPct =
    initialTotalSeconds > 0
      ? ((initialTotalSeconds - secondsLeft) / initialTotalSeconds) * 100
      : 0;

  const subjectTopics = topics.filter((t) => t.subjectId === subjectId);
  const subjectTasks = tasks.filter((t) => t.subjectId === subjectId && !t.completed);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
        .slice(0, 12),
    [sessions]
  );

  const isBreak = preset === 'short5' || preset === 'long15';
  const ringR = 112;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Focus Timer
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Only confirmed study sessions add to your actual study hours, streaks, and XP.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Timer Console */}
        <Card className="lg:col-span-7 flex flex-col items-center p-6 sm:p-8">
          {/* Preset Segmented Control */}
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
            {[
              { id: 'focus25' as const, label: '25m Focus' },
              { id: 'short5' as const, label: '5m Short Break' },
              { id: 'long15' as const, label: '15m Long Break' },
              { id: 'custom' as const, label: 'Custom' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                  preset === p.id
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="mt-4 flex items-center gap-2">
              <Input
                type="number"
                min={1}
                max={180}
                value={customMinutes}
                onChange={(e) => {
                  setCustomMinutes(e.target.value);
                  if (!isRunning) {
                    const m = Math.max(1, Math.min(180, Number(e.target.value) || 25));
                    setSecondsLeft(m * 60);
                  }
                }}
                className="w-24 text-center font-mono"
                aria-label="Custom timer minutes"
              />
              <span className="text-xs text-zinc-500">minutes</span>
            </div>
          )}

          {/* Circular Countdown */}
          <div className="relative my-8 flex h-[256px] w-[256px] items-center justify-center">
            <svg width="256" height="256" className="-rotate-90">
              <defs>
                <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={isBreak ? '#10B981' : '#8B5CF6'} />
                  <stop offset="100%" stopColor={isBreak ? '#06B6D4' : '#3B82F6'} />
                </linearGradient>
              </defs>
              <circle
                cx="128"
                cy="128"
                r={ringR}
                fill="none"
                strokeWidth="10"
                className="stroke-zinc-200 dark:stroke-zinc-800/80"
              />
              <circle
                cx="128"
                cy="128"
                r={ringR}
                fill="none"
                stroke="url(#focusRingGrad)"
                strokeWidth="10"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="font-mono text-5xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {mm}:{ss}
              </div>
              <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                {isBreak ? 'Recovery break' : `${sessionType} session`}
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={handleToggleRun} className="min-w-36">
              {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isRunning ? 'Pause' : secondsLeft < initialTotalSeconds ? 'Resume' : 'Start'}</span>
            </Button>
            <Button size="lg" variant="secondary" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </Button>
            {!isBreak && secondsLeft < initialTotalSeconds && (
              <Button
                size="lg"
                variant="emerald"
                onClick={handleFinishEarly}
                disabled={subjects.length === 0}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete</span>
              </Button>
            )}
          </div>
        </Card>

        {/* Session Configuration */}
        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Session setup
          </h2>

          <div>
            <FieldLabel htmlFor="ft-mode">Session category</FieldLabel>
            <Select
              id="ft-mode"
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value as 'Focus' | 'Coding' | 'Revision')}
            >
              <option value="Focus">Deep Focus (+15 XP)</option>
              <option value="Coding">Practical Coding (+15 XP)</option>
              <option value="Revision">Revision Session (+15 XP)</option>
            </Select>
          </div>

          <div>
            <FieldLabel htmlFor="ft-subject">Subject</FieldLabel>
            <Select
              id="ft-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setTopicId('');
                setTaskId('');
              }}
            >
              {subjects.length === 0 && <option value="">Add a subject first</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <FieldLabel htmlFor="ft-topic">Topic (optional)</FieldLabel>
            <Select
              id="ft-topic"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              <option value="">General subject focus</option>
              {subjectTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>

          {subjectTasks.length > 0 && (
            <div>
              <FieldLabel htmlFor="ft-task">Linked task (optional)</FieldLabel>
              <Select
                id="ft-task"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
              >
                <option value="">No linked task</option>
                {subjectTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="ft-notes">Session intention / notes</FieldLabel>
            <Textarea
              id="ft-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="One specific thing to finish during this timer..."
              maxLength={500}
            />
          </div>
        </Card>
      </div>

      {/* Session History */}
      <Card className="overflow-hidden">
        <div className="border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Recent study sessions
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Confirmed sessions count toward hours, subject progress, and streaks.
          </p>
        </div>

        {recentSessions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No sessions recorded yet"
              description="Start a focus timer block and confirm it when finished to log real study time."
            />
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
            {recentSessions.map((sess) => {
              const subj = subjectMap.get(sess.subjectId);
              const topic = topicMap.get(sess.topicId);
              return (
                <div
                  key={sess.id}
                  className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {subj?.name || 'Subject'}
                      {topic ? ` · ${topic.title}` : ''}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{sess.sessionType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatReadableDate(sess.sessionDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={sess.confirmed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}>
                        {sess.confirmed ? 'Confirmed' : 'Unconfirmed (excluded)'}
                      </span>
                      {sess.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-xs">{sess.notes}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs font-medium text-zinc-900 tabular-nums dark:text-zinc-200">
                      {formatMinutes(sess.durationMinutes)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:text-rose-500"
                      aria-label="Delete study session"
                      onClick={() => {
                        if (user) {
                          void deleteStudySession(user.uid, sess.id);
                          toast.success('Session removed');
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Post-Session Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm study session"
        description="Did you stay focused and genuinely complete this study block?"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-[#0B0B0F]">
            <div className="flex justify-between">
              <span className="text-zinc-500">Subject</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {subjectMap.get(subjectId)?.name || '—'}
              </span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-zinc-500">Duration</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                {pendingMinutes} minutes
              </span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-zinc-500">Category</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{sessionType}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => void handleConfirmSession(false)}
            >
              No, don&apos;t count hours
            </Button>
            <Button
              variant="emerald"
              disabled={saving || !subjectId}
              onClick={() => void handleConfirmSession(true)}
            >
              Yes, confirm (+15 XP)
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
