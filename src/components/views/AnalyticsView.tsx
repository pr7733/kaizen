import React, { useMemo, useState } from 'react';
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useKaizen } from '../../context/KaizenContext';
import { ACCENT_COLORS, TOPIC_STATUSES } from '../../lib/constants';
import { formatReadableDate } from '../../lib/kaizenMath';
import { cn, formatMinutes } from '../../lib/utils';
import { Button, Card } from '../ui/Primitives';

const HEATMAP_COLORS = [
  'bg-zinc-200/80 dark:bg-zinc-800/80',
  'bg-violet-500/25',
  'bg-violet-500/50',
  'bg-blue-500/70',
  'bg-emerald-500',
];

export function AnalyticsView() {
  const {
    profile,
    topics,
    tasks,
    sessions,
    subjectStats,
    dailyMinutesMap,
    qualifiedDays,
    weeklySeries,
    monthlyKaizenSeries,
    weeklyReport,
    monthlyReport,
    heatmapWeeks,
    todayKey,
  } = useKaizen();

  const [reportTab, setReportTab] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);
  const [calMonthOffset, setCalMonthOffset] = useState(0);

  // Calendar grid for browsed month
  const calendarData = useMemo(() => {
    const base = parseISO(todayKey);
    const viewDate = new Date(base.getFullYear(), base.getMonth() + calMonthOffset, 1);
    const start = startOfMonth(viewDate);
    const end = endOfMonth(viewDate);
    const days = eachDayOfInterval({ start, end });
    // Monday-based leading offset (0 = Mon, 6 = Sun)
    const leadingBlanks = (getDay(start) + 6) % 7;
    return {
      monthTitle: format(viewDate, 'MMMM yyyy'),
      leadingBlanks,
      days,
    };
  }, [todayKey, calMonthOffset]);

  const selectedDayMinutes = dailyMinutesMap.get(selectedDayKey) || 0;
  const selectedDayTasks = tasks.filter(
    (t) => t.completed && t.completedDate === selectedDayKey
  );
  const selectedDayQualified = qualifiedDays.has(selectedDayKey);

  // Subject time distribution
  const subjectChartData = useMemo(
    () =>
      subjectStats
        .filter((s) => s.totalMinutes > 0)
        .map((s) => ({
          name: s.subject.name.length > 18 ? `${s.subject.name.slice(0, 17)}…` : s.subject.name,
          fullName: s.subject.name,
          hours: Number((s.totalMinutes / 60).toFixed(2)),
          color: ACCENT_COLORS[s.subject.accentColor].hex,
        })),
    [subjectStats]
  );

  // Topic mastery status distribution
  const topicDistribution = useMemo(() => {
    const palette: Record<string, string> = {
      'Not Started': '#52525B',
      Learning: '#3B82F6',
      Practicing: '#8B5CF6',
      'Revision Required': '#F59E0B',
      Mastered: '#10B981',
    };
    return TOPIC_STATUSES.map((status) => ({
      name: status,
      value: topics.filter((t) => t.status === status).length,
      color: palette[status],
    })).filter((d) => d.value > 0);
  }, [topics]);

  // Focus session performance by type
  const sessionTypeData = useMemo(() => {
    const types = ['Focus', 'Coding', 'Revision', 'Manual'] as const;
    return types.map((t) => {
      const subset = sessions.filter((s) => s.confirmed && s.sessionType === t);
      return {
        type: t,
        sessions: subset.length,
        hours: Number((subset.reduce((a, b) => a + b.durationMinutes, 0) / 60).toFixed(2)),
      };
    });
  }, [sessions]);

  const formatDelta = (delta: number, suffix: string) => {
    if (delta === 0) return <span className="text-zinc-500">Same as last week</span>;
    const positive = delta > 0;
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1',
          positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
        )}
      >
        {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {positive ? '+' : ''}
        {delta}
        {suffix} vs prev week
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Analytics &amp; Consistency
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Measure real study hours, subject balance, streaks, and monthly improvement.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit dark:bg-zinc-900">
          {(['weekly', 'monthly'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setReportTab(t)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer',
                reportTab === t
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 dark:text-zinc-400'
              )}
            >
              {t} report
            </button>
          ))}
        </div>
      </div>

      {/* Weekly / Monthly Report Summary */}
      {reportTab === 'weekly' ? (
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Weekly report · {weeklyReport.weekRangeLabel}
              </h2>
              <p className="text-xs text-zinc-500">
                Live comparison against the previous calendar week
              </p>
            </div>
            <div className="text-xs text-zinc-500">
              Best: <span className="text-emerald-600 dark:text-emerald-400 font-medium">{weeklyReport.bestSubject}</span>
              {' · '}
              Needs focus: <span className="text-amber-600 dark:text-amber-400 font-medium">{weeklyReport.weakestSubject}</span>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-zinc-200 pt-5 dark:border-white/[0.06]">
            <div>
              <div className="text-xs text-zinc-500">Study time</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {formatMinutes(weeklyReport.totalMinutes)}
              </div>
              <div className="mt-1 text-xs">{formatDelta(Math.round(weeklyReport.deltaMinutes), 'm')}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Tasks completed</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {weeklyReport.tasksCompleted}
              </div>
              <div className="mt-1 text-xs">{formatDelta(weeklyReport.deltaTasks, '')}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Topics mastered</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {weeklyReport.topicsMastered}
              </div>
              <div className="mt-1 text-xs text-zinc-500 tabular-nums">
                {weeklyReport.prevTopicsMastered} previous week
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">XP earned</div>
              <div className="mt-1 font-mono text-xl font-semibold text-violet-600 tabular-nums dark:text-violet-400">
                +{weeklyReport.xpEarned} XP
              </div>
              <div className="mt-1 text-xs">{formatDelta(weeklyReport.deltaXp, ' XP')}</div>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Monthly report · {monthlyReport.monthLabel}
            </h2>
            <p className="text-xs text-zinc-500">
              Active on {monthlyReport.activeDays} days ({monthlyReport.consistencyPct}% consistency so far this month)
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-zinc-200 pt-5 dark:border-white/[0.06]">
            <div>
              <div className="text-xs text-zinc-500">Total studied</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {formatMinutes(monthlyReport.monthMinutes)}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Tasks completed</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
                {monthlyReport.monthTasks}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Topics mastered</div>
              <div className="mt-1 font-mono text-xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {monthlyReport.monthTopics}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-500">Monthly XP earned</div>
              <div className="mt-1 font-mono text-xl font-semibold text-violet-600 tabular-nums dark:text-violet-400">
                +{monthlyReport.monthXp} XP
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Contribution Heatmap (GitHub style) */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Study consistency heatmap
            </h2>
            <p className="text-xs text-zinc-500">
              Last 16 weeks · Minimum {profile?.dailyMinStreakMinutes || 30}m/day keeps your streak active
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span>Less</span>
            {HEATMAP_COLORS.map((cls, i) => (
              <span key={i} className={cn('h-3 w-3 rounded-[3px]', cls)} />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1.5">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((cell) => (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDayKey(cell.dateKey)}
                    title={`${formatReadableDate(cell.dateKey)}: ${formatMinutes(cell.minutes)} · ${cell.tasksCompleted} tasks`}
                    className={cn(
                      'h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-125 cursor-pointer',
                      cell.isFuture ? 'opacity-20 bg-zinc-700' : HEATMAP_COLORS[cell.level],
                      selectedDayKey === cell.dateKey && 'ring-2 ring-violet-400 ring-offset-1 ring-offset-[#111115]'
                    )}
                    aria-label={`${cell.dateKey}, ${formatMinutes(cell.minutes)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-white/[0.06]">
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {formatReadableDate(selectedDayKey)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatMinutes(selectedDayMinutes)} studied</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{selectedDayTasks.length} tasks completed</span>
          <span aria-hidden="true">·</span>
          <span className={selectedDayQualified ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}>
            {selectedDayQualified ? 'Streak day qualified' : 'Below streak minimum'}
          </span>
        </div>
      </Card>

      {/* Interactive Monthly Calendar + Daily Hours Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              {calendarData.monthTitle}
            </h2>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Previous month"
                onClick={() => setCalMonthOffset((o) => o - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Next month"
                onClick={() => setCalMonthOffset((o) => o + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-zinc-500">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d} className="py-1 font-medium">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: calendarData.leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {calendarData.days.map((date) => {
              const dk = format(date, 'yyyy-MM-dd');
              const mins = dailyMinutesMap.get(dk) || 0;
              const hasTask = tasks.some((t) => t.completed && t.completedDate === dk);
              const isToday = dk === todayKey;
              const selected = dk === selectedDayKey;
              const qualified = qualifiedDays.has(dk);

              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setSelectedDayKey(dk)}
                  className={cn(
                    'flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors cursor-pointer tabular-nums',
                    qualified
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : mins > 0
                      ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70',
                    isToday && 'font-semibold ring-1 ring-blue-500/60',
                    selected && 'ring-2 ring-violet-500'
                  )}
                >
                  <span>{format(date, 'd')}</span>
                  {hasTask && (
                    <span className="mt-0.5 h-1 w-1 rounded-full bg-violet-400" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Daily / Monthly Study Hours Chart */}
        <Card className="lg:col-span-7 p-6">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            {reportTab === 'weekly' ? 'Daily study hours (last 7 days)' : 'Daily study hours (last 30 days)'}
          </h2>
          <p className="mb-4 text-xs text-zinc-500">Confirmed study sessions converted to hours</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={reportTab === 'weekly' ? weeklySeries : monthlyKaizenSeries}
                margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717A', fontSize: 11 }}
                  interval={reportTab === 'monthly' ? 4 : 0}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  unit="h"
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
                <Bar dataKey="hours" name="Hours" fill="#3B82F6" radius={[5, 5, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom 3 Charts: Subject Distribution, Topic Mastery, Focus Sessions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Subject time distribution
          </h2>
          <p className="mb-4 text-xs text-zinc-500">Confirmed hours by subject</p>
          {subjectChartData.length === 0 ? (
            <p className="py-16 text-center text-xs text-zinc-500">
              Log confirmed sessions to visualize subject balance.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subjectChartData}
                    dataKey="hours"
                    nameKey="fullName"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {subjectChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121218',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: '#F4F4F5',
                    }}
                    formatter={(val) => [`${val} hrs`, 'Invested']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Topic mastery breakdown
          </h2>
          <p className="mb-4 text-xs text-zinc-500">{topics.length} total tracked topics</p>
          {topicDistribution.length === 0 ? (
            <p className="py-16 text-center text-xs text-zinc-500">
              Add topics inside My Learning to see mastery progress.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicDistribution} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={108}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#A1A1AA', fontSize: 11 }}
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
                  <Bar dataKey="value" name="Topics" radius={[0, 5, 5, 0]} maxBarSize={20}>
                    {topicDistribution.map((d, idx) => (
                      <Cell key={idx} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Focus session performance
          </h2>
          <p className="mb-4 text-xs text-zinc-500">Confirmed hours by session category</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sessionTypeData} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="type"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717A', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717A', fontSize: 12 }}
                  unit="h"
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
                <Bar dataKey="hours" name="Hours" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
