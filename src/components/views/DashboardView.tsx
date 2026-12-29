import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Award,
  BarChart3,
  BookOpen,
  Check,
  Clock,
  Flame,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Timer,
  Trophy,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { ACCENT_COLORS, MOTIVATIONAL_LINES, XP_VALUES } from '../../lib/constants';
import { toggleTaskComplete } from '../../lib/firestoreService';
import { cn, formatHoursDecimal, formatMinutes, getGreeting } from '../../lib/utils';
import type { StudyTask } from '../../types/kaizen';
import { AddSubjectModal, LogSessionModal, TaskModal } from '../QuickModals';
import {
  Button,
  Card,
  CircularProgress,
  EmptyState,
  ProgressBar,
} from '../ui/Primitives';

export function DashboardView() {
  const {
    user,
    profile,
    subjects,
    topics,
    tasks,
    todayKey,
    todayStudyMinutes,
    todayCompletionPct,
    totalStudyMinutes,
    totalCompletedTasks,
    totalMasteredTopics,
    currentStreak,
    longestStreak,
    totalEarnedXp,
    levelInfo,
    weeklySeries,
    achievements,
    subjectStats,
    todayKaizenScore,
    setActiveView,
    launchFocus,
    seedWorkspace,
    notifyXp,
  } = useKaizen();

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const now = new Date();
  const greeting = getGreeting(now.getHours());
  const dateLabel = format(now, 'EEEE, MMMM d, yyyy');
  const dailyQuote = MOTIVATIONAL_LINES[now.getDate() % MOTIVATIONAL_LINES.length];

  const dailyTargetMinutes = profile?.dailyTargetMinutes || 180;
  const remainingMinutes = Math.max(0, dailyTargetMinutes - todayStudyMinutes);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  const todayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.scheduledDate === todayKey)
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [tasks, todayKey]
  );

  const recentUnlocked = useMemo(
    () => achievements.filter((a) => a.unlocked).slice(0, 4),
    [achievements]
  );

  const attentionSubjects = useMemo(
    () =>
      [...subjectStats]
        .sort((a, b) => a.totalMinutes - b.totalMinutes || a.completionPct - b.completionPct)
        .slice(0, 3),
    [subjectStats]
  );

  const handleToggleTask = async (task: StudyTask) => {
    if (!user) return;
    const nextDone = !task.completed;
    const awarded = await toggleTaskComplete(user.uid, task, nextDone);
    if (nextDone) {
      if (awarded) {
        notifyXp(XP_VALUES.task, `Completed: ${task.title}`);
      } else {
        toast.success(`Completed: ${task.title}`);
      }
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedWorkspace();
    } finally {
      setSeeding(false);
    }
  };

  const displayName = profile?.displayName?.split(' ')[0] || 'Engineer';

  return (
    <div className="space-y-8">
      {/* First-time Workspace Setup Banner */}
      {profile && !profile.seededInitialSubjects && subjects.length === 0 && (
        <Card className="border-violet-500/30 bg-gradient-to-br from-violet-950/35 via-[#111115] to-blue-950/20 p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-violet-400">
                <Rocket className="h-3.5 w-3.5" />
                <span>Workspace setup</span>
              </div>
              <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">
                Initialize your 10 core engineering subjects
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Load Python, Machine Learning, PyTorch, LangChain &amp; LangGraph, RAG &amp; AI
                Agents, MCP, LangSmith, CUDA, Scikit-learn, and AI Engineering Projects along with
                starter rewards. All metrics start strictly at zero.
              </p>
            </div>
            <Button size="lg" onClick={() => void handleSeed()} disabled={seeding}>
              {seeding ? 'Setting up...' : 'Initialize Workspace'}
            </Button>
          </div>
        </Card>
      )}

      {/* A. Welcome & B. Daily Progress Hero Split */}
      <div className="grid gap-6 lg:grid-cols-12 items-stretch">
        <Card className="lg:col-span-8 flex flex-col justify-between p-6 sm:p-7">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>{dateLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                {currentStreak} day streak
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Kaizen score: {todayKaizenScore}/100</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
              {greeting}, {displayName}.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {dailyQuote}
            </p>
          </div>

          {/* Quick Actions */}
          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Button size="sm" onClick={() => setTaskModalOpen(true)} disabled={subjects.length === 0}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add study task</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                launchFocus({
                  subjectId: subjects[0]?.id || '',
                  topicId: '',
                  taskId: '',
                  mode: 'Focus',
                })
              }
            >
              <Timer className="h-3.5 w-3.5" />
              <span>Start focus</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSessionModalOpen(true)}
              disabled={subjects.length === 0}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Log session</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setActiveView('analytics')}>
              <BarChart3 className="h-3.5 w-3.5" />
              <span>View progress</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSubjectModalOpen(true)}>
              <BookOpen className="h-3.5 w-3.5" />
              <span>Add subject</span>
            </Button>
          </div>
        </Card>

        {/* B. Circular Daily Progress Indicator */}
        <Card className="lg:col-span-4 flex flex-col items-center justify-center p-6 text-center">
          <div className="mb-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Today&apos;s study completion
          </div>
          <CircularProgress
            pct={todayCompletionPct}
            centerTop={`${todayCompletionPct}%`}
            centerBottom={remainingMinutes > 0 ? `${formatMinutes(remainingMinutes)} left` : 'Goal reached'}
          />
          <div className="mt-4 flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>
              Target:{' '}
              <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                {formatMinutes(dailyTargetMinutes)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Completed:{' '}
              <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                {formatMinutes(todayStudyMinutes)}
              </strong>
            </span>
          </div>
        </Card>
      </div>

      {/* C. Statistics Strip */}
      <Card className="grid grid-cols-2 divide-y divide-zinc-200 dark:divide-white/[0.06] sm:grid-cols-4 lg:grid-cols-7 sm:divide-y-0 sm:divide-x">
        {[
          { label: 'Study hours', value: `${formatHoursDecimal(totalStudyMinutes)}h`, sub: 'confirmed' },
          { label: 'Current streak', value: `${currentStreak}d`, sub: 'consecutive' },
          { label: 'Longest streak', value: `${longestStreak}d`, sub: 'personal best' },
          { label: 'Completed tasks', value: String(totalCompletedTasks), sub: 'all time' },
          { label: 'Topics mastered', value: String(totalMasteredTopics), sub: `of ${topics.length}` },
          { label: 'Total XP', value: totalEarnedXp.toLocaleString(), sub: `Lv.${levelInfo.level}` },
          { label: 'Current rank', value: levelInfo.title, sub: `${levelInfo.progressPct}% to next` },
        ].map((stat) => (
          <div key={stat.label} className="px-4 py-4">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {stat.label}
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-zinc-900 tabular-nums dark:text-zinc-50 truncate">
              {stat.value}
            </div>
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">{stat.sub}</div>
          </div>
        ))}
      </Card>

      {/* Main Content Grid: Today's Plan + Weekly Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* D. Today's Learning Plan */}
        <Card className="lg:col-span-7 flex flex-col p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Today&apos;s learning plan
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {todayTasks.filter((t) => t.completed).length} of {todayTasks.length} scheduled tasks completed
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setActiveView('tasks')}>
              Open planner
            </Button>
          </div>

          {todayTasks.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No tasks scheduled for today"
              description="Plan one focused coding or study block to build momentum toward your daily goal."
              action={
                <Button
                  size="sm"
                  onClick={() => setTaskModalOpen(true)}
                  disabled={subjects.length === 0}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add today&apos;s first task
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06]">
              {todayTasks.map((task) => {
                const subj = subjectMap.get(task.subjectId);
                const topic = topicMap.get(task.topicId);
                const accent = subj ? ACCENT_COLORS[subj.accentColor] : ACCENT_COLORS.violet;
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-4 py-3.5 transition-opacity"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleTask(task)}
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                        className={cn(
                          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-150 cursor-pointer',
                          task.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-zinc-300 hover:border-violet-500 dark:border-zinc-700'
                        )}
                      >
                        {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={cn(
                            'text-sm font-medium truncate',
                            task.completed
                              ? 'text-zinc-400 line-through dark:text-zinc-500'
                              : 'text-zinc-900 dark:text-zinc-100'
                          )}
                        >
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className={accent.text}>{subj?.name || 'Subject'}</span>
                          {topic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[160px]">{topic.title}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{task.plannedMinutes}m planned</span>
                          {task.actualMinutes > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                                {task.actualMinutes}m spent
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span
                            className={cn(
                              task.priority === 'High'
                                ? 'text-rose-500 dark:text-rose-400'
                                : task.priority === 'Medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-zinc-500'
                            )}
                          >
                            {task.priority}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!task.completed && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          launchFocus({
                            subjectId: task.subjectId,
                            topicId: task.topicId,
                            taskId: task.id,
                            mode: task.taskType === 'Revision' ? 'Revision' : task.taskType === 'Coding' ? 'Coding' : 'Focus',
                          })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Start</span>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* E. Weekly Study Activity Chart */}
        <Card className="lg:col-span-5 flex flex-col p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Weekly study activity
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Confirmed study hours across the last 7 days
              </p>
            </div>
            <span className="font-mono text-xs text-violet-600 dark:text-violet-400 tabular-nums">
              {formatMinutes(weeklySeries.reduce((a, b) => a + b.minutes, 0))}
            </span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="label"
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
                  cursor={{ fill: 'rgba(139,92,246,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#121218',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: 10,
                    fontSize: 12,
                    color: '#F4F4F5',
                  }}
                  formatter={(value) => [`${value} hrs`, 'Studied']}
                />
                <Bar
                  dataKey="hours"
                  fill="#8B5CF6"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Subjects needing attention + Recent achievements */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Subjects needing attention
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Lowest invested time or mastery progress
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setActiveView('learning')}>
              Manage all
            </Button>
          </div>

          {attentionSubjects.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              Add subjects in My Learning to track mastery balance.
            </p>
          ) : (
            <div className="space-y-4">
              {attentionSubjects.map((st) => {
                const accent = ACCENT_COLORS[st.subject.accentColor];
                return (
                  <div key={st.subject.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {st.subject.name}
                      </span>
                      <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                        {formatMinutes(st.totalMinutes)} · {st.completionPct}%
                      </span>
                    </div>
                    <ProgressBar value={st.completionPct} barClassName={accent.bar} heightClass="h-1.5" />
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* F. Recent Achievements */}
        <Card className="lg:col-span-6 p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Recent achievements
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {achievements.filter((a) => a.unlocked).length} of {achievements.length} badges unlocked
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setActiveView('achievements')}>
              View all
            </Button>
          </div>

          {recentUnlocked.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-300 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <Flame className="h-5 w-5 text-violet-400 shrink-0" />
              <span>
                Complete your first study task or confirmed focus session to unlock{' '}
                <strong className="text-zinc-900 dark:text-zinc-200">First Step</strong>.
              </span>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {recentUnlocked.map((ach) => (
                <div
                  key={ach.id}
                  className="flex items-center gap-3 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3.5 py-3 dark:border-white/[0.06] dark:bg-[#0B0B0F]"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                    {ach.iconKey === 'trophy' ? (
                      <Trophy className="h-4 w-4" />
                    ) : (
                      <Award className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {ach.title}
                    </div>
                    <div className="truncate text-[11px] text-zinc-500">{ach.description}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <TaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} />
      <LogSessionModal open={sessionModalOpen} onClose={() => setSessionModalOpen(false)} />
      <AddSubjectModal open={subjectModalOpen} onClose={() => setSubjectModalOpen(false)} />
    </div>
  );
}
