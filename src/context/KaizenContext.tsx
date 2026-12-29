import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { toast } from 'sonner';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  awardXpOnce,
  ensureUserProfile,
  initializeStarterCurriculum,
  updateProfileSettings,
  userCol,
} from '../lib/firestoreService';
import {
  buildAchievementContext,
  buildDailyMinutesMap,
  buildHeatmapWeeks,
  calculateKaizenScoreForDate,
  calculateStreaks,
  computeMonthlyReport,
  computeSubjectStats,
  computeWeeklyReport,
  evaluateAchievements,
  getLastNDaysSeries,
  getLevelInfo,
  getLocalDateKey,
  getWeekStartKey,
} from '../lib/kaizenMath';
import { XP_VALUES } from '../lib/constants';
import type {
  AppView,
  DailyReflection,
  LevelInfo,
  RedemptionRecord,
  RewardItem,
  StudySession,
  StudyTask,
  Subject,
  SubjectStats,
  Topic,
  UserProfile,
  XpEvent,
} from '../types/kaizen';

interface FocusPreset {
  subjectId: string;
  topicId: string;
  taskId: string;
  mode: 'Focus' | 'Coding' | 'Revision';
}

interface KaizenContextValue {
  authReady: boolean;
  user: User | null;
  dataLoading: boolean;
  profile: UserProfile | null;
  subjects: Subject[];
  topics: Topic[];
  tasks: StudyTask[];
  sessions: StudySession[];
  reflections: DailyReflection[];
  xpEvents: XpEvent[];
  rewards: RewardItem[];
  redemptions: RedemptionRecord[];
  activeView: AppView;
  setActiveView: (v: AppView) => void;
  focusPreset: FocusPreset | null;
  launchFocus: (preset: FocusPreset) => void;
  clearFocusPreset: () => void;
  levelUpInfo: LevelInfo | null;
  dismissLevelUp: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  seedWorkspace: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  todayKey: string;
  totalEarnedXp: number;
  availableXp: number;
  levelInfo: LevelInfo;
  dailyMinutesMap: Map<string, number>;
  todayStudyMinutes: number;
  todayCompletionPct: number;
  totalStudyMinutes: number;
  totalCompletedTasks: number;
  totalMasteredTopics: number;
  currentStreak: number;
  longestStreak: number;
  qualifiedDays: Set<string>;
  subjectStats: SubjectStats[];
  todayKaizenScore: number;
  achievements: ReturnType<typeof evaluateAchievements>;
  weeklySeries: ReturnType<typeof getLastNDaysSeries>;
  monthlyKaizenSeries: ReturnType<typeof getLastNDaysSeries>;
  weeklyReport: ReturnType<typeof computeWeeklyReport>;
  monthlyReport: ReturnType<typeof computeMonthlyReport>;
  heatmapWeeks: ReturnType<typeof buildHeatmapWeeks>;
  notifyXp: (amount: number, label: string) => void;
  exportBackupJson: () => void;
}

const KaizenContext = createContext<KaizenContextValue | null>(null);

export function KaizenProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [reflections, setReflections] = useState<DailyReflection[]>([]);
  const [xpEvents, setXpEvents] = useState<XpEvent[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [focusPreset, setFocusPreset] = useState<FocusPreset | null>(null);
  const [levelUpInfo, setLevelUpInfo] = useState<LevelInfo | null>(null);

  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());

  // Track previous values to fire celebrations ONLY on real live changes after initial load
  const hydratedRef = useRef(false);
  const prevLevelRef = useRef<number | null>(null);
  const prevUnlockedIdsRef = useRef<Set<string> | null>(null);
  const prevDailyGoalDoneRef = useRef<boolean | null>(null);
  const awardedMilestonesRef = useRef<Set<string>>(new Set());

  // Refresh local date key periodically without causing polling reads
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Test Firestore connectivity once on startup
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setSubjects([]);
        setTopics([]);
        setTasks([]);
        setSessions([]);
        setReflections([]);
        setXpEvents([]);
        setRewards([]);
        setRedemptions([]);
        hydratedRef.current = false;
        prevLevelRef.current = null;
        prevUnlockedIdsRef.current = null;
        prevDailyGoalDoneRef.current = null;
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  // Live Firestore subscriptions strictly gated on authReady && verified uid
  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    setDataLoading(true);
    let cancelled = false;
    const unsubs: (() => void)[] = [];

    const setup = async () => {
      try {
        await ensureUserProfile(
          uid,
          user?.email || '',
          user?.displayName || 'Engineer'
        );
      } catch (err) {
        console.error(err);
      }
      if (cancelled) return;

      unsubs.push(
        onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            if (snap.exists()) {
              setProfile(snap.data() as UserProfile);
            }
            setDataLoading(false);
          },
          (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
        )
      );

      const bindList = <T,>(
        colName: string,
        maxCount: number,
        setter: (items: T[]) => void
      ) => {
        const path = `users/${uid}/${colName}`;
        const q = query(userCol(uid, colName), where('ownerId', '==', uid), limit(maxCount));
        unsubs.push(
          onSnapshot(
            q,
            (snap) => {
              const items = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Record<string, unknown>),
              })) as T[];
              setter(items);
            },
            (error) => handleFirestoreError(error, OperationType.LIST, path)
          )
        );
      };

      bindList<Subject>('subjects', 100, setSubjects);
      bindList<Topic>('topics', 500, setTopics);
      bindList<StudyTask>('tasks', 500, setTasks);
      bindList<StudySession>('sessions', 1000, setSessions);
      bindList<DailyReflection>('reflections', 365, setReflections);
      bindList<XpEvent>('xpEvents', 1500, setXpEvents);
      bindList<RewardItem>('rewards', 100, setRewards);
      bindList<RedemptionRecord>('redemptions', 200, setRedemptions);
    };

    void setup();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, emailVerified, user?.email, user?.displayName]);

  // Apply theme class to <html>
  useEffect(() => {
    const theme = profile?.theme ?? 'dark';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile?.theme]);

  // Derived real metrics
  const totalEarnedXp = useMemo(
    () => xpEvents.reduce((acc, e) => acc + e.amount, 0),
    [xpEvents]
  );

  const availableXp = Math.max(0, totalEarnedXp - (profile?.xpSpent || 0));
  const levelInfo = useMemo(() => getLevelInfo(totalEarnedXp), [totalEarnedXp]);

  const dailyMinutesMap = useMemo(() => buildDailyMinutesMap(sessions), [sessions]);
  const todayStudyMinutes = dailyMinutesMap.get(todayKey) || 0;
  const dailyTargetMinutes = profile?.dailyTargetMinutes || 180;
  const minStreakMinutes = profile?.dailyMinStreakMinutes || 30;

  const todayCompletionPct = Math.min(
    100,
    Math.round((todayStudyMinutes / Math.max(1, dailyTargetMinutes)) * 100)
  );

  const totalStudyMinutes = useMemo(
    () => sessions.filter((s) => s.confirmed).reduce((acc, s) => acc + s.durationMinutes, 0),
    [sessions]
  );

  const totalCompletedTasks = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  const totalMasteredTopics = useMemo(
    () => topics.filter((t) => t.status === 'Mastered').length,
    [topics]
  );

  const { currentStreak, longestStreak, qualifiedDays } = useMemo(
    () => calculateStreaks(dailyMinutesMap, minStreakMinutes, todayKey),
    [dailyMinutesMap, minStreakMinutes, todayKey]
  );

  const subjectStats = useMemo(
    () => computeSubjectStats(subjects, topics, tasks, sessions),
    [subjects, topics, tasks, sessions]
  );

  const todayReflection = useMemo(
    () => reflections.find((r) => r.dateKey === todayKey),
    [reflections, todayKey]
  );

  const todayKaizenScore = useMemo(
    () =>
      calculateKaizenScoreForDate(
        todayKey,
        dailyMinutesMap,
        minStreakMinutes,
        tasks,
        sessions,
        todayReflection
      ),
    [todayKey, dailyMinutesMap, minStreakMinutes, tasks, sessions, todayReflection]
  );

  const achievementCtx = useMemo(
    () =>
      buildAchievementContext(
        subjectStats,
        topics,
        tasks,
        sessions,
        reflections,
        longestStreak,
        currentStreak
      ),
    [subjectStats, topics, tasks, sessions, reflections, longestStreak, currentStreak]
  );

  const achievements = useMemo(
    () => evaluateAchievements(achievementCtx),
    [achievementCtx]
  );

  const weeklySeries = useMemo(
    () =>
      getLastNDaysSeries(
        7,
        dailyMinutesMap,
        tasks,
        sessions,
        reflections,
        minStreakMinutes,
        todayKey
      ),
    [dailyMinutesMap, tasks, sessions, reflections, minStreakMinutes, todayKey]
  );

  const monthlyKaizenSeries = useMemo(
    () =>
      getLastNDaysSeries(
        30,
        dailyMinutesMap,
        tasks,
        sessions,
        reflections,
        minStreakMinutes,
        todayKey
      ),
    [dailyMinutesMap, tasks, sessions, reflections, minStreakMinutes, todayKey]
  );

  const weeklyReport = useMemo(
    () =>
      computeWeeklyReport(
        subjectStats,
        topics,
        tasks,
        sessions,
        xpEvents,
        currentStreak,
        todayKey
      ),
    [subjectStats, topics, tasks, sessions, xpEvents, currentStreak, todayKey]
  );

  const monthlyReport = useMemo(
    () => computeMonthlyReport(tasks, sessions, topics, xpEvents, todayKey),
    [tasks, sessions, topics, xpEvents, todayKey]
  );

  const heatmapWeeks = useMemo(
    () => buildHeatmapWeeks(dailyMinutesMap, tasks, dailyTargetMinutes, todayKey, 16),
    [dailyMinutesMap, tasks, dailyTargetMinutes, todayKey]
  );

  // Automatic deduplicated milestone bonuses (7-day streak & weekly goal)
  useEffect(() => {
    if (!uid || !emailVerified || dataLoading || !profile) return;

    const checkMilestones = async () => {
      if (currentStreak >= 7) {
        const milestoneBlock = Math.floor(currentStreak / 7) * 7;
        const eventId = `streak7_${milestoneBlock}_${todayKey.slice(0, 7)}`;
        const hasEvent = xpEvents.some((e) => e.id === eventId);
        if (!hasEvent && !awardedMilestonesRef.current.has(eventId)) {
          awardedMilestonesRef.current.add(eventId);
          const awarded = await awardXpOnce(
            uid,
            eventId,
            'streak_7',
            `streak_${milestoneBlock}`,
            `Maintained a ${milestoneBlock}-day study streak`,
            todayKey
          );
          if (awarded) {
            toast.success(`${milestoneBlock}-day streak milestone`, {
              description: `+${XP_VALUES.streak_7} XP awarded for consistency.`,
            });
          }
        }
      }

      if (weeklyReport.totalMinutes >= (profile.weeklyTargetMinutes || 1260)) {
        const weekKey = getWeekStartKey(todayKey);
        const eventId = `weekgoal_${weekKey}`;
        const hasEvent = xpEvents.some((e) => e.id === eventId);
        if (!hasEvent && !awardedMilestonesRef.current.has(eventId)) {
          awardedMilestonesRef.current.add(eventId);
          const awarded = await awardXpOnce(
            uid,
            eventId,
            'weekly_goal',
            weekKey,
            `Completed weekly study target (${weekKey})`,
            todayKey
          );
          if (awarded) {
            toast.success('Weekly study goal reached', {
              description: `+${XP_VALUES.weekly_goal} XP bonus earned.`,
            });
          }
        }
      }
    };

    void checkMilestones();
  }, [
    uid,
    emailVerified,
    dataLoading,
    profile,
    currentStreak,
    weeklyReport.totalMinutes,
    xpEvents,
    todayKey,
  ]);

  // Live celebrations (level-up, achievement unlock, daily goal reached)
  useEffect(() => {
    if (dataLoading || !profile) return;

    if (!hydratedRef.current) {
      // Wait one tick after profile resolves so initial snapshot doesn't trigger false celebrations
      const t = window.setTimeout(() => {
        prevLevelRef.current = levelInfo.level;
        prevUnlockedIdsRef.current = new Set(
          achievements.filter((a) => a.unlocked).map((a) => a.id)
        );
        prevDailyGoalDoneRef.current = todayStudyMinutes >= dailyTargetMinutes;
        hydratedRef.current = true;
      }, 600);
      return () => window.clearTimeout(t);
    }

    if (prevLevelRef.current !== null && levelInfo.level > prevLevelRef.current) {
      setLevelUpInfo(levelInfo);
    }
    prevLevelRef.current = levelInfo.level;

    if (prevUnlockedIdsRef.current !== null) {
      for (const ach of achievements) {
        if (ach.unlocked && !prevUnlockedIdsRef.current.has(ach.id)) {
          toast.success(`Achievement unlocked: ${ach.title}`, {
            description: ach.description,
          });
        }
      }
    }
    prevUnlockedIdsRef.current = new Set(
      achievements.filter((a) => a.unlocked).map((a) => a.id)
    );

    const isDailyDone = todayStudyMinutes >= dailyTargetMinutes;
    if (prevDailyGoalDoneRef.current === false && isDailyDone) {
      toast.success('Daily study target reached', {
        description: `You completed ${Math.round(dailyTargetMinutes / 60 * 10) / 10} hours today.`,
      });
    }
    prevDailyGoalDoneRef.current = isDailyDone;
  }, [dataLoading, profile, levelInfo, achievements, todayStudyMinutes, dailyTargetMinutes]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      toast.error('Sign-in cancelled or failed. Please try again.');
      console.error(err);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const seedWorkspace = useCallback(async () => {
    if (!uid) return;
    await initializeStarterCurriculum(uid);
    toast.success('KaizenOS workspace initialized', {
      description: '10 core AI & engineering subjects and starter rewards are ready.',
    });
  }, [uid]);

  const toggleTheme = useCallback(async () => {
    if (!uid || !profile) return;
    const next = profile.theme === 'dark' ? 'light' : 'dark';
    await updateProfileSettings(uid, { theme: next });
  }, [uid, profile]);

  const launchFocus = useCallback((preset: FocusPreset) => {
    setFocusPreset(preset);
    setActiveView('timer');
  }, []);

  const clearFocusPreset = useCallback(() => {
    setFocusPreset(null);
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUpInfo(null);
  }, []);

  const notifyXp = useCallback((amount: number, label: string) => {
    toast.success(`+${amount} XP`, { description: label });
  }, []);

  const exportBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'KaizenOS',
      profile,
      subjects,
      topics,
      tasks,
      sessions,
      reflections,
      xpEvents,
      rewards,
      redemptions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizenos-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Backup exported', {
      description: `Saved kaizenos-backup-${todayKey}.json`,
    });
  }, [
    profile,
    subjects,
    topics,
    tasks,
    sessions,
    reflections,
    xpEvents,
    rewards,
    redemptions,
    todayKey,
  ]);

  const value: KaizenContextValue = {
    authReady,
    user,
    dataLoading,
    profile,
    subjects,
    topics,
    tasks,
    sessions,
    reflections,
    xpEvents,
    rewards,
    redemptions,
    activeView,
    setActiveView,
    focusPreset,
    launchFocus,
    clearFocusPreset,
    levelUpInfo,
    dismissLevelUp,
    signInWithGoogle,
    logout,
    seedWorkspace,
    toggleTheme,
    todayKey,
    totalEarnedXp,
    availableXp,
    levelInfo,
    dailyMinutesMap,
    todayStudyMinutes,
    todayCompletionPct,
    totalStudyMinutes,
    totalCompletedTasks,
    totalMasteredTopics,
    currentStreak,
    longestStreak,
    qualifiedDays,
    subjectStats,
    todayKaizenScore,
    achievements,
    weeklySeries,
    monthlyKaizenSeries,
    weeklyReport,
    monthlyReport,
    heatmapWeeks,
    notifyXp,
    exportBackupJson,
  };

  return <KaizenContext.Provider value={value}>{children}</KaizenContext.Provider>;
}

export function useKaizen(): KaizenContextValue {
  const ctx = useContext(KaizenContext);
  if (!ctx) throw new Error('useKaizen must be used within KaizenProvider');
  return ctx;
}
