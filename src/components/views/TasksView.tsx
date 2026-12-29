import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckSquare,
  Edit2,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { ACCENT_COLORS, XP_VALUES } from '../../lib/constants';
import {
  deleteTask,
  rescheduleTask,
  toggleTaskComplete,
} from '../../lib/firestoreService';
import { formatReadableDate, getPreviousDateKey } from '../../lib/kaizenMath';
import { cn } from '../../lib/utils';
import type { StudyTask, TaskPriority } from '../../types/kaizen';
import { TaskModal } from '../QuickModals';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
} from '../ui/Primitives';

type TabKey = 'today' | 'upcoming' | 'overdue' | 'completed';

export function TasksView() {
  const { user, subjects, topics, tasks, todayKey, launchFocus, notifyXp } = useKaizen();

  const [tab, setTab] = useState<TabKey>('today');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<StudyTask | null>(null);
  const [newDate, setNewDate] = useState(todayKey);
  const [newDeadline, setNewDeadline] = useState('');

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  const categorized = useMemo(() => {
    const today: StudyTask[] = [];
    const upcoming: StudyTask[] = [];
    const overdue: StudyTask[] = [];
    const completed: StudyTask[] = [];

    for (const t of tasks) {
      if (t.completed) {
        completed.push(t);
      } else if (
        t.scheduledDate < todayKey ||
        (t.deadline && t.deadline < todayKey)
      ) {
        overdue.push(t);
      } else if (t.scheduledDate === todayKey) {
        today.push(t);
      } else {
        upcoming.push(t);
      }
    }

    const byPriority = (a: StudyTask, b: StudyTask) => {
      const rank = { High: 0, Medium: 1, Low: 2 };
      return rank[a.priority] - rank[b.priority];
    };

    return {
      today: today.sort(byPriority),
      upcoming: upcoming.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
      overdue: overdue.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
      completed: completed.sort((a, b) =>
        (b.completedDate || '').localeCompare(a.completedDate || '')
      ),
    };
  }, [tasks, todayKey]);

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categorized[tab].filter((t) => {
      if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [categorized, tab, search, subjectFilter, priorityFilter]);

  const handleToggle = async (task: StudyTask) => {
    if (!user) return;
    const next = !task.completed;
    const awarded = await toggleTaskComplete(user.uid, task, next);
    if (next) {
      if (awarded) {
        notifyXp(XP_VALUES.task, `Completed: ${task.title}`);
      } else {
        toast.success(`Completed: ${task.title}`);
      }
    }
  };

  const handleDelete = async (task: StudyTask) => {
    if (!user) return;
    await deleteTask(user.uid, task.id);
    toast.success('Task deleted');
  };

  const openReschedule = (task: StudyTask) => {
    setRescheduleTarget(task);
    setNewDate(task.scheduledDate < todayKey ? todayKey : task.scheduledDate);
    setNewDeadline(task.deadline);
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !rescheduleTarget || !newDate) return;
    await rescheduleTask(user.uid, rescheduleTarget.id, newDate, newDeadline);
    toast.success(`Rescheduled to ${formatReadableDate(newDate)}`);
    setRescheduleTarget(null);
  };

  const tabs: { id: TabKey; label: string; count: number }[] = [
    { id: 'today', label: "Today's Tasks", count: categorized.today.length },
    { id: 'upcoming', label: 'Upcoming', count: categorized.upcoming.length },
    { id: 'overdue', label: 'Overdue', count: categorized.overdue.length },
    { id: 'completed', label: 'Completed', count: categorized.completed.length },
  ];

  const defaultModalDate = tab === 'upcoming' ? getPreviousDateKey(todayKey, -1) : todayKey;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Daily Tasks
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Plan, execute, and complete tasks linked directly to your subjects and XP ledger.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTask(null);
            setTaskModalOpen(true);
          }}
          disabled={subjects.length === 0}
        >
          <Plus className="h-4 w-4" />
          <span>Add task</span>
        </Button>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 w-fit dark:bg-zinc-900">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer tabular-nums',
                tab === t.id
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              )}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-48 pl-8 py-1.5 text-xs"
            />
          </div>
          <Select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="w-40 py-1.5 text-xs"
          >
            <option value="all">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="w-32 py-1.5 text-xs"
          >
            <option value="all">All priority</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>
        </div>
      </div>

      {/* Task List */}
      <Card className="overflow-hidden">
        {visibleTasks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title={
                tab === 'overdue'
                  ? 'No overdue tasks'
                  : tab === 'completed'
                  ? 'No completed tasks yet'
                  : 'No tasks in this view'
              }
              description={
                subjects.length === 0
                  ? 'Add a subject in My Learning before scheduling tasks.'
                  : 'Create a focused study task with duration, subject, and priority.'
              }
              action={
                tab !== 'overdue' && subjects.length > 0 ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add task
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
            {visibleTasks.map((task) => {
              const subj = subjectMap.get(task.subjectId);
              const topic = topicMap.get(task.topicId);
              const accent = subj ? ACCENT_COLORS[subj.accentColor] : ACCENT_COLORS.violet;
              const isOverdue = !task.completed && (task.scheduledDate < todayKey || (Boolean(task.deadline) && task.deadline < todayKey));

              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void handleToggle(task)}
                      aria-label={task.completed ? 'Mark task incomplete' : 'Complete task'}
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer',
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
                          'text-sm font-medium',
                          task.completed
                            ? 'text-zinc-400 line-through dark:text-zinc-500'
                            : 'text-zinc-900 dark:text-zinc-100'
                        )}
                      >
                        {task.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className={accent.text}>{subj?.name || 'Subject'}</span>
                        {topic && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{topic.title}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{task.taskType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{task.plannedMinutes}m</span>
                        {task.actualMinutes > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {task.actualMinutes}m actual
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
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={cn(isOverdue && 'text-rose-500 font-medium')}>
                          {task.completed
                            ? `Done ${formatReadableDate(task.completedDate)}`
                            : formatReadableDate(task.scheduledDate)}
                        </span>
                      </div>
                      {task.notes && (
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                          {task.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                    {!task.completed && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-violet-500 hover:bg-violet-500/10"
                        aria-label="Start focus session for task"
                        title="Start focus session"
                        onClick={() =>
                          launchFocus({
                            subjectId: task.subjectId,
                            topicId: task.topicId,
                            taskId: task.id,
                            mode:
                              task.taskType === 'Revision'
                                ? 'Revision'
                                : task.taskType === 'Coding'
                                ? 'Coding'
                                : 'Focus',
                          })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label="Reschedule task"
                      title="Reschedule"
                      onClick={() => openReschedule(task)}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label="Edit task"
                      title="Edit"
                      onClick={() => {
                        setEditingTask(task);
                        setTaskModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-zinc-400 hover:text-rose-500"
                      aria-label="Delete task"
                      title="Delete"
                      onClick={() => void handleDelete(task)}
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

      <TaskModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        editingTask={editingTask}
        defaultDate={defaultModalDate}
      />

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule task"
        description={rescheduleTarget?.title}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={(e) => void submitReschedule(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="rs-date">New scheduled date</FieldLabel>
            <Input
              id="rs-date"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="rs-deadline">Deadline (optional)</FieldLabel>
            <Input
              id="rs-deadline"
              type="date"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save date</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
