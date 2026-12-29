import React, { useEffect, useMemo, useState } from 'react';
import { NotebookPen, Save } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { XP_VALUES } from '../../lib/constants';
import { saveDailyReflection } from '../../lib/firestoreService';
import { calculateKaizenScoreForDate, formatReadableDate } from '../../lib/kaizenMath';
import { cn, formatMinutes } from '../../lib/utils';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  ProgressBar,
  Textarea,
} from '../ui/Primitives';

export function KaizenLogView() {
  const {
    user,
    profile,
    reflections,
    tasks,
    sessions,
    dailyMinutesMap,
    todayKey,
    weeklySeries,
    monthlyKaizenSeries,
    notifyXp,
  } = useKaizen();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [trendRange, setTrendRange] = useState<'7d' | '30d'>('7d');

  const [learnedToday, setLearnedToday] = useState('');
  const [independentImplementation, setIndependentImplementation] = useState('');
  const [mistakesEncountered, setMistakesEncountered] = useState('');
  const [improveTomorrow, setImproveTomorrow] = useState('');
  const [saving, setSaving] = useState(false);

  const activeReflection = useMemo(
    () => reflections.find((r) => r.dateKey === selectedDate),
    [reflections, selectedDate]
  );

  useEffect(() => {
    setLearnedToday(activeReflection?.learnedToday || '');
    setIndependentImplementation(activeReflection?.independentImplementation || '');
    setMistakesEncountered(activeReflection?.mistakesEncountered || '');
    setImproveTomorrow(activeReflection?.improveTomorrow || '');
  }, [activeReflection, selectedDate]);

  const minStreakMinutes = profile?.dailyMinStreakMinutes || 30;
  const previewComplete =
    learnedToday.trim().length > 0 &&
    independentImplementation.trim().length > 0 &&
    mistakesEncountered.trim().length > 0 &&
    improveTomorrow.trim().length > 0;

  const liveScore = useMemo(() => {
    const simulated = {
      id: selectedDate,
      ownerId: user?.uid || '',
      dateKey: selectedDate,
      learnedToday,
      independentImplementation,
      mistakesEncountered,
      improveTomorrow,
      completed: previewComplete,
      kaizenScore: 0,
    };
    return calculateKaizenScoreForDate(
      selectedDate,
      dailyMinutesMap,
      minStreakMinutes,
      tasks,
      sessions,
      simulated
    );
  }, [
    selectedDate,
    user?.uid,
    learnedToday,
    independentImplementation,
    mistakesEncountered,
    improveTomorrow,
    previewComplete,
    dailyMinutesMap,
    minStreakMinutes,
    tasks,
    sessions,
  ]);

  // Transparent breakdown for selected date
  const breakdown = useMemo(() => {
    const mins = dailyMinutesMap.get(selectedDate) || 0;
    const consistency =
      mins >= minStreakMinutes
        ? 25
        : mins > 0
        ? Math.round((mins / Math.max(1, minStreakMinutes)) * 15)
        : 0;
    const dayTasks = tasks.filter((t) => t.completed && t.completedDate === selectedDate);
    const taskPts = Math.min(25, dayTasks.length * 10);
    const codingCount =
      sessions.filter((s) => s.confirmed && s.sessionDate === selectedDate && s.sessionType === 'Coding').length +
      dayTasks.filter((t) => t.taskType === 'Coding').length;
    const codingPts = Math.min(20, codingCount * 10);
    const revCount =
      sessions.filter((s) => s.confirmed && s.sessionDate === selectedDate && s.sessionType === 'Revision').length +
      dayTasks.filter((t) => t.taskType === 'Revision').length;
    const revPts = Math.min(15, revCount * 8);
    const reflPts = previewComplete ? 15 : 0;

    return [
      { label: `Study consistency (${formatMinutes(mins)})`, pts: consistency, max: 25 },
      { label: `Completed tasks (${dayTasks.length})`, pts: taskPts, max: 25 },
      { label: `Practical coding (${codingCount})`, pts: codingPts, max: 20 },
      { label: `Revision sessions (${revCount})`, pts: revPts, max: 15 },
      { label: 'Daily reflection completed', pts: reflPts, max: 15 },
    ];
  }, [selectedDate, dailyMinutesMap, minStreakMinutes, tasks, sessions, previewComplete]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const awarded = await saveDailyReflection(
        user.uid,
        selectedDate,
        {
          learnedToday,
          independentImplementation,
          mistakesEncountered,
          improveTomorrow,
          kaizenScore: liveScore,
        },
        Boolean(activeReflection)
      );
      toast.success(`Reflection saved (${selectedDate})`);
      if (awarded) {
        notifyXp(XP_VALUES.reflection, 'Daily Kaizen reflection completed');
      }
    } finally {
      setSaving(false);
    }
  };

  const timeline = useMemo(
    () => [...reflections].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [reflections]
  );

  const chartSeries = trendRange === '7d' ? weeklySeries : monthlyKaizenSeries;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Kaizen Daily Improvement
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Reflect honestly at the end of each day. Your Kaizen score is earned from real work only.
          </p>
        </div>
        <input
          type="date"
          value={selectedDate}
          max={todayKey}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-100"
          aria-label="Select reflection date"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Reflection Form */}
        <Card className="lg:col-span-7 p-6">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-white/[0.06]">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Daily reflection · {formatReadableDate(selectedDate)}
                </h2>
                <p className="text-xs text-zinc-500">
                  Answer all 4 prompts to mark complete and earn +10 XP once.
                </p>
              </div>
              {activeReflection?.completed && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Completed
                </span>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-1">1. What did I learn today?</FieldLabel>
              <Textarea
                id="ref-1"
                rows={3}
                value={learnedToday}
                onChange={(e) => setLearnedToday(e.target.value)}
                placeholder="Core concepts, mental models, or patterns that clicked..."
                maxLength={2000}
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-2">2. What can I implement independently?</FieldLabel>
              <Textarea
                id="ref-2"
                rows={3}
                value={independentImplementation}
                onChange={(e) => setIndependentImplementation(e.target.value)}
                placeholder="Functions, architectures, or workflows you can build without looking up a tutorial..."
                maxLength={2000}
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-3">3. What mistakes or difficulties did I encounter?</FieldLabel>
              <Textarea
                id="ref-3"
                rows={3}
                value={mistakesEncountered}
                onChange={(e) => setMistakesEncountered(e.target.value)}
                placeholder="Bugs, misunderstandings, distractions, or knowledge gaps..."
                maxLength={2000}
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-4">4. What should I improve tomorrow?</FieldLabel>
              <Textarea
                id="ref-4"
                rows={3}
                value={improveTomorrow}
                onChange={(e) => setImproveTomorrow(e.target.value)}
                placeholder="One concrete 1% improvement for tomorrow's session..."
                maxLength={2000}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                <span>{saving ? 'Saving...' : 'Save reflection'}</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Kaizen Score Breakdown */}
        <Card className="lg:col-span-5 p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-zinc-500">Daily Kaizen score</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-4xl font-semibold text-zinc-900 tabular-nums dark:text-white">
                  {liveScore}
                </span>
                <span className="font-mono text-sm text-zinc-500">/ 100</span>
              </div>
            </div>
            <div className="text-right text-xs text-zinc-500 max-w-[160px]">
              Calculated strictly from logged study, tasks, practice, and reflection.
            </div>
          </div>

          <ProgressBar
            value={liveScore}
            barClassName="bg-gradient-to-r from-violet-500 via-blue-500 to-emerald-500"
            heightClass="h-2.5"
          />

          <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-white/[0.06]">
            {breakdown.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400">{item.label}</span>
                  <span className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {item.pts}/{item.max}
                  </span>
                </div>
                <ProgressBar
                  value={item.pts}
                  max={item.max}
                  heightClass="h-1.5"
                  barClassName={item.pts === item.max ? 'bg-emerald-500' : 'bg-violet-500'}
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Improvement Trend Chart */}
      <Card className="p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Kaizen improvement trend
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Daily score progression based on actual saved activity
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-zinc-200/70 p-1 dark:bg-zinc-900">
            {(['7d', '30d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTrendRange(r)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium cursor-pointer',
                  trendRange === r
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 dark:text-zinc-400'
                )}
              >
                {r === '7d' ? 'Last 7 days' : 'Last 30 days'}
              </button>
            ))}
          </div>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="kaizenAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#71717A', fontSize: 12 }}
              />
              <YAxis
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#71717A', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121218',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 10,
                  fontSize: 12,
                  color: '#F4F4F5',
                }}
              />
              <Area
                type="monotone"
                dataKey="kaizenScore"
                name="Kaizen Score"
                stroke="#10B981"
                strokeWidth={2}
                fill="url(#kaizenAreaGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Past Reflections Timeline */}
      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-zinc-900 dark:text-zinc-50">
          Reflection timeline
        </h2>
        {timeline.length === 0 ? (
          <EmptyState
            icon={<NotebookPen className="h-5 w-5" />}
            title="No reflections yet"
            description="Write your first daily reflection above to start building a searchable engineering journal."
          />
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
            {timeline.map((ref) => (
              <button
                key={ref.dateKey}
                type="button"
                onClick={() => setSelectedDate(ref.dateKey)}
                className="flex w-full items-start justify-between gap-4 py-4 text-left hover:opacity-90 cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatReadableDate(ref.dateKey)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={ref.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}>
                      {ref.completed ? 'Complete' : 'Draft'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {ref.learnedToday || ref.improveTomorrow || 'No summary saved yet.'}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-violet-600 dark:text-violet-400 tabular-nums shrink-0">
                  {ref.kaizenScore}/100
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
