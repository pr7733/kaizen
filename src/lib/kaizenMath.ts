import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import type {
  AchievementContext,
  DailyReflection,
  LevelInfo,
  StudySession,
  StudyTask,
  Subject,
  SubjectStats,
  Topic,
  XpEvent,
} from '../types/kaizen';
import { ACHIEVEMENTS, LEVEL_TABLE } from './constants';

/** Always format local calendar date as YYYY-MM-DD (never UTC toISOString drift). */
export function getLocalDateKey(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

export function getPreviousDateKey(dateKey: string, daysAgo: number): string {
  return format(subDays(parseISO(dateKey), daysAgo), 'yyyy-MM-dd');
}

export function getWeekStartKey(dateKey: string): string {
  return format(startOfWeek(parseISO(dateKey), { weekStartsOn: 1 }), 'yyyy-MM-dd');
}

export function formatReadableDate(dateKey: string): string {
  if (!dateKey) return '—';
  return format(parseISO(dateKey), 'MMM d, yyyy');
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, totalXp);
  let current: (typeof LEVEL_TABLE)[number] = LEVEL_TABLE[0];
  let next: (typeof LEVEL_TABLE)[number] | null = LEVEL_TABLE[1] ?? null;

  for (let i = 0; i < LEVEL_TABLE.length; i++) {
    if (safeXp >= LEVEL_TABLE[i].minXp) {
      current = LEVEL_TABLE[i];
      next = LEVEL_TABLE[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      maxXp: null,
      progressPct: 100,
      xpIntoLevel: safeXp - current.minXp,
      xpForNext: null,
    };
  }

  const span = next.minXp - current.minXp;
  const into = safeXp - current.minXp;
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    maxXp: next.minXp,
    progressPct: Math.min(100, Math.round((into / span) * 100)),
    xpIntoLevel: into,
    xpForNext: Math.max(0, next.minXp - safeXp),
  };
}

/** Daily study minutes strictly from confirmed study sessions. */
export function buildDailyMinutesMap(sessions: StudySession[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) {
    if (!s.confirmed) continue;
    map.set(s.sessionDate, (map.get(s.sessionDate) || 0) + s.durationMinutes);
  }
  return map;
}

/** Calculate current & longest streaks using local date keys only. */
export function calculateStreaks(
  dailyMinutes: Map<string, number>,
  minStreakMinutes: number,
  todayKey: string = getLocalDateKey()
): { currentStreak: number; longestStreak: number; qualifiedDays: Set<string> } {
  const qualifiedDays = new Set<string>();
  dailyMinutes.forEach((mins, dateKey) => {
    if (mins >= minStreakMinutes) {
      qualifiedDays.add(dateKey);
    }
  });

  // Current streak: counts backwards from today if today qualifies, else from yesterday
  let currentStreak = 0;
  let cursor = qualifiedDays.has(todayKey)
    ? todayKey
    : getPreviousDateKey(todayKey, 1);

  while (qualifiedDays.has(cursor)) {
    currentStreak++;
    cursor = getPreviousDateKey(cursor, 1);
  }

  // Longest streak across all qualified days
  const sorted = Array.from(qualifiedDays).sort();
  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of sorted) {
    if (prev && format(addDays(parseISO(prev), 1), 'yyyy-MM-dd') === day) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = day;
  }

  return { currentStreak, longestStreak, qualifiedDays };
}

/** Real Kaizen score (0-100) from actual activity only; zero passive drift. */
export function calculateKaizenScoreForDate(
  dateKey: string,
  dailyMinutes: Map<string, number>,
  minStreakMinutes: number,
  tasks: StudyTask[],
  sessions: StudySession[],
  reflection?: DailyReflection
): number {
  const mins = dailyMinutes.get(dateKey) || 0;
  const consistencyPts =
    mins >= minStreakMinutes
      ? 25
      : mins > 0
      ? Math.round((mins / Math.max(1, minStreakMinutes)) * 15)
      : 0;

  const dayTasks = tasks.filter((t) => t.completed && t.completedDate === dateKey);
  const taskPts = Math.min(25, dayTasks.length * 10);

  const dayCoding =
    sessions.filter((s) => s.confirmed && s.sessionDate === dateKey && s.sessionType === 'Coding')
      .length +
    dayTasks.filter((t) => t.taskType === 'Coding').length;
  const codingPts = Math.min(20, dayCoding * 10);

  const dayRevision =
    sessions.filter((s) => s.confirmed && s.sessionDate === dateKey && s.sessionType === 'Revision')
      .length +
    dayTasks.filter((t) => t.taskType === 'Revision').length;
  const revisionPts = Math.min(15, dayRevision * 8);

  const reflectionComplete =
    reflection &&
    reflection.completed &&
    reflection.learnedToday.trim().length > 0 &&
    reflection.improveTomorrow.trim().length > 0;
  const reflectionPts = reflectionComplete ? 15 : 0;

  return Math.min(100, consistencyPts + taskPts + codingPts + revisionPts + reflectionPts);
}

export function computeSubjectStats(
  subjects: Subject[],
  topics: Topic[],
  tasks: StudyTask[],
  sessions: StudySession[]
): SubjectStats[] {
  return [...subjects]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((subject) => {
      const sTopics = topics.filter((t) => t.subjectId === subject.id);
      const totalTopics = sTopics.length;
      const masteredTopics = sTopics.filter((t) => t.status === 'Mastered').length;
      const learningTopics = sTopics.filter((t) => t.status === 'Learning').length;
      const practicingTopics = sTopics.filter((t) => t.status === 'Practicing').length;
      const revisionTopics = sTopics.filter((t) => t.status === 'Revision Required').length;

      const sSessions = sessions.filter((s) => s.subjectId === subject.id && s.confirmed);
      const totalMinutes = sSessions.reduce((acc, s) => acc + s.durationMinutes, 0);

      const sTasks = tasks.filter((t) => t.subjectId === subject.id);
      const completedTasks = sTasks.filter((t) => t.completed).length;
      const pendingTasks = sTasks.filter((t) => !t.completed).length;

      const dates = [
        subject.lastStudiedDate,
        ...sSessions.map((s) => s.sessionDate),
        ...sTasks.filter((t) => t.completed).map((t) => t.completedDate),
      ].filter(Boolean);
      const lastStudiedDate = dates.length > 0 ? dates.sort().reverse()[0] : '';

      const completionPct =
        totalTopics > 0 ? Math.round((masteredTopics / totalTopics) * 100) : 0;

      return {
        subject,
        totalTopics,
        masteredTopics,
        learningTopics,
        practicingTopics,
        revisionTopics,
        completionPct,
        totalMinutes,
        completedTasks,
        pendingTasks,
        lastStudiedDate,
      };
    });
}

export function buildAchievementContext(
  subjectStats: SubjectStats[],
  topics: Topic[],
  tasks: StudyTask[],
  sessions: StudySession[],
  reflections: DailyReflection[],
  longestStreak: number,
  currentStreak: number
): AchievementContext {
  const confirmedSessions = sessions.filter((s) => s.confirmed);
  const completedTasks = tasks.filter((t) => t.completed);

  const totalMinutes = confirmedSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const codingSessionsCount =
    confirmedSessions.filter((s) => s.sessionType === 'Coding').length +
    completedTasks.filter((t) => t.taskType === 'Coding').length;
  const revisionSessionsCount =
    confirmedSessions.filter((s) => s.sessionType === 'Revision').length +
    completedTasks.filter((t) => t.taskType === 'Revision').length;
  const focusSessionsCount = confirmedSessions.filter((s) => s.sessionType === 'Focus').length;

  return {
    completedTasks: completedTasks.length,
    longestStreak,
    currentStreak,
    masteredTopics: topics.filter((t) => t.status === 'Mastered').length,
    codingSessionsCount,
    revisionSessionsCount,
    focusSessionsCount,
    completedReflections: reflections.filter((r) => r.completed).length,
    totalStudyHours: totalMinutes / 60,
    hasMasteredSubject: subjectStats.some(
      (s) => s.totalTopics > 0 && s.masteredTopics === s.totalTopics
    ),
  };
}

export function evaluateAchievements(ctx: AchievementContext) {
  return ACHIEVEMENTS.map((def) => {
    const progress = def.getProgress(ctx);
    const unlocked = progress >= def.target;
    const pct = Math.min(100, Math.round((progress / Math.max(1, def.target)) * 100));
    return {
      ...def,
      progress,
      unlocked,
      pct,
    };
  });
}

export function getLastNDaysSeries(
  days: number,
  dailyMinutes: Map<string, number>,
  tasks: StudyTask[],
  sessions: StudySession[],
  reflections: DailyReflection[],
  minStreakMinutes: number,
  todayKey: string = getLocalDateKey()
) {
  const reflectionMap = new Map(reflections.map((r) => [r.dateKey, r]));
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const dateKey = getPreviousDateKey(todayKey, i);
    const mins = dailyMinutes.get(dateKey) || 0;
    const completedTasksCount = tasks.filter(
      (t) => t.completed && t.completedDate === dateKey
    ).length;
    const kaizenScore = calculateKaizenScoreForDate(
      dateKey,
      dailyMinutes,
      minStreakMinutes,
      tasks,
      sessions,
      reflectionMap.get(dateKey)
    );
    result.push({
      dateKey,
      label: format(parseISO(dateKey), days <= 7 ? 'EEE' : 'MMM d'),
      minutes: mins,
      hours: Number((mins / 60).toFixed(2)),
      completedTasks: completedTasksCount,
      kaizenScore,
    });
  }
  return result;
}

export function computeWeeklyReport(
  subjectStats: SubjectStats[],
  topics: Topic[],
  tasks: StudyTask[],
  sessions: StudySession[],
  xpEvents: XpEvent[],
  currentStreak: number,
  todayKey: string = getLocalDateKey()
) {
  const thisWeekStart = startOfWeek(parseISO(todayKey), { weekStartsOn: 1 });
  const thisWeekEnd = endOfWeek(parseISO(todayKey), { weekStartsOn: 1 });
  const prevWeekStart = subDays(thisWeekStart, 7);
  const prevWeekEnd = subDays(thisWeekStart, 1);

  const inRange = (d: string, start: Date, end: Date) =>
    Boolean(d) && d >= format(start, 'yyyy-MM-dd') && d <= format(end, 'yyyy-MM-dd');

  const thisSessions = sessions.filter(
    (s) => s.confirmed && inRange(s.sessionDate, thisWeekStart, thisWeekEnd)
  );
  const prevSessions = sessions.filter(
    (s) => s.confirmed && inRange(s.sessionDate, prevWeekStart, prevWeekEnd)
  );

  const totalMinutes = thisSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const prevMinutes = prevSessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const tasksCompleted = tasks.filter(
    (t) => t.completed && inRange(t.completedDate, thisWeekStart, thisWeekEnd)
  ).length;
  const prevTasksCompleted = tasks.filter(
    (t) => t.completed && inRange(t.completedDate, prevWeekStart, prevWeekEnd)
  ).length;

  const topicsMastered = topics.filter(
    (t) => t.status === 'Mastered' && inRange(t.masteredAt, thisWeekStart, thisWeekEnd)
  ).length;
  const prevTopicsMastered = topics.filter(
    (t) => t.status === 'Mastered' && inRange(t.masteredAt, prevWeekStart, prevWeekEnd)
  ).length;

  const xpEarned = xpEvents
    .filter((e) => inRange(e.dateKey, thisWeekStart, thisWeekEnd))
    .reduce((acc, e) => acc + e.amount, 0);
  const prevXpEarned = xpEvents
    .filter((e) => inRange(e.dateKey, prevWeekStart, prevWeekEnd))
    .reduce((acc, e) => acc + e.amount, 0);

  // Per-subject minutes this week
  const subjMinutes = new Map<string, number>();
  for (const s of thisSessions) {
    subjMinutes.set(s.subjectId, (subjMinutes.get(s.subjectId) || 0) + s.durationMinutes);
  }

  let bestSubject = '—';
  let bestMinutes = -1;
  let weakestSubject = '—';
  let weakestMinutes = Infinity;

  for (const st of subjectStats) {
    const m = subjMinutes.get(st.subject.id) || 0;
    if (m > bestMinutes) {
      bestMinutes = m;
      bestSubject = st.subject.name;
    }
    if (m < weakestMinutes) {
      weakestMinutes = m;
      weakestSubject = st.subject.name;
    }
  }

  return {
    weekRangeLabel: `${format(thisWeekStart, 'MMM d')} – ${format(thisWeekEnd, 'MMM d')}`,
    totalMinutes,
    prevMinutes,
    deltaMinutes: totalMinutes - prevMinutes,
    tasksCompleted,
    prevTasksCompleted,
    deltaTasks: tasksCompleted - prevTasksCompleted,
    topicsMastered,
    prevTopicsMastered,
    xpEarned,
    prevXpEarned,
    deltaXp: xpEarned - prevXpEarned,
    bestSubject: bestMinutes > 0 ? bestSubject : '—',
    bestMinutes: bestMinutes > 0 ? bestMinutes : 0,
    weakestSubject: subjectStats.length > 0 ? weakestSubject : '—',
    currentStreak,
  };
}

export function computeMonthlyReport(
  tasks: StudyTask[],
  sessions: StudySession[],
  topics: Topic[],
  xpEvents: XpEvent[],
  todayKey: string = getLocalDateKey()
) {
  const now = parseISO(todayKey);
  const start = startOfMonth(now);
  const end = endOfMonth(now);
  const startKey = format(start, 'yyyy-MM-dd');
  const endKey = format(end, 'yyyy-MM-dd');

  const days = eachDayOfInterval({ start, end });
  const dailyMap = buildDailyMinutesMap(sessions);

  const monthMinutes = sessions
    .filter((s) => s.confirmed && s.sessionDate >= startKey && s.sessionDate <= endKey)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const monthTasks = tasks.filter(
    (t) => t.completed && t.completedDate >= startKey && t.completedDate <= endKey
  ).length;

  const monthTopics = topics.filter(
    (t) => t.status === 'Mastered' && t.masteredAt >= startKey && t.masteredAt <= endKey
  ).length;

  const monthXp = xpEvents
    .filter((e) => e.dateKey >= startKey && e.dateKey <= endKey)
    .reduce((acc, e) => acc + e.amount, 0);

  const activeDays = days.filter(
    (d) => (dailyMap.get(format(d, 'yyyy-MM-dd')) || 0) > 0
  ).length;

  const dailySeries = days.map((d) => {
    const dk = format(d, 'yyyy-MM-dd');
    return {
      dateKey: dk,
      day: format(d, 'd'),
      hours: Number(((dailyMap.get(dk) || 0) / 60).toFixed(2)),
      minutes: dailyMap.get(dk) || 0,
    };
  });

  return {
    monthLabel: format(now, 'MMMM yyyy'),
    monthMinutes,
    monthTasks,
    monthTopics,
    monthXp,
    activeDays,
    daysInMonth: days.length,
    consistencyPct: Math.round((activeDays / Math.max(1, Number(format(now, 'd')))) * 100),
    dailySeries,
  };
}

/** GitHub-style 16-week contribution heatmap array aligned by Monday weeks. */
export function buildHeatmapWeeks(
  dailyMinutes: Map<string, number>,
  tasks: StudyTask[],
  dailyTargetMinutes: number,
  todayKey: string = getLocalDateKey(),
  weeksCount: number = 16
) {
  const end = endOfWeek(parseISO(todayKey), { weekStartsOn: 1 });
  const start = subDays(end, weeksCount * 7 - 1);
  const allDays = eachDayOfInterval({ start, end });

  const weeks: {
    dateKey: string;
    minutes: number;
    tasksCompleted: number;
    level: 0 | 1 | 2 | 3 | 4;
    isFuture: boolean;
  }[][] = [];

  for (let w = 0; w < weeksCount; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = allDays[w * 7 + d];
      const dateKey = format(date, 'yyyy-MM-dd');
      const minutes = dailyMinutes.get(dateKey) || 0;
      const tasksCompleted = tasks.filter(
        (t) => t.completed && t.completedDate === dateKey
      ).length;
      const ratio = minutes / Math.max(1, dailyTargetMinutes);
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (minutes > 0 && ratio < 0.25) level = 1;
      else if (ratio >= 0.25 && ratio < 0.6) level = 2;
      else if (ratio >= 0.6 && ratio < 1) level = 3;
      else if (ratio >= 1) level = 4;

      col.push({
        dateKey,
        minutes,
        tasksCompleted,
        level,
        isFuture: dateKey > todayKey,
      });
    }
    weeks.push(col);
  }
  return weeks;
}
