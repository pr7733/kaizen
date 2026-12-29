export type AccentColor = 'violet' | 'blue' | 'emerald' | 'amber' | 'cyan' | 'rose';
export type ProficiencyLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Master';
export type TopicStatus =
  | 'Not Started'
  | 'Learning'
  | 'Practicing'
  | 'Revision Required'
  | 'Mastered';
export type TaskPriority = 'Low' | 'Medium' | 'High';
export type TaskType = 'Study' | 'Coding' | 'Revision';
export type SessionType = 'Focus' | 'Coding' | 'Revision' | 'Manual';
export type XpSourceType =
  | 'task'
  | 'focus_session'
  | 'revision_session'
  | 'reflection'
  | 'topic_mastered'
  | 'streak_7'
  | 'weekly_goal';

export type AppView =
  | 'dashboard'
  | 'learning'
  | 'tasks'
  | 'timer'
  | 'kaizen'
  | 'analytics'
  | 'achievements'
  | 'settings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  dailyTargetMinutes: number;
  dailyMinStreakMinutes: number;
  weeklyTargetMinutes: number;
  monthlyTargetMinutes: number;
  topicMasteryGoal: number;
  codingExerciseGoal: number;
  xpSpent: number;
  theme: 'dark' | 'light';
  seededInitialSubjects: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  accentColor: AccentColor;
  proficiency: ProficiencyLevel;
  goalTopics: number;
  lastStudiedDate: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Topic {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  status: TopicStatus;
  notes: string;
  masteredAt: string;
  understandingConfirmed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subjectId: string;
  topicId: string;
  plannedMinutes: number;
  actualMinutes: number;
  priority: TaskPriority;
  taskType: TaskType;
  scheduledDate: string;
  deadline: string;
  notes: string;
  completed: boolean;
  completedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudySession {
  id: string;
  ownerId: string;
  subjectId: string;
  topicId: string;
  taskId: string;
  sessionType: SessionType;
  durationMinutes: number;
  sessionDate: string;
  confirmed: boolean;
  notes: string;
  createdAt?: unknown;
}

export interface DailyReflection {
  id: string;
  ownerId: string;
  dateKey: string;
  learnedToday: string;
  independentImplementation: string;
  mistakesEncountered: string;
  improveTomorrow: string;
  completed: boolean;
  kaizenScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface XpEvent {
  id: string;
  ownerId: string;
  sourceType: XpSourceType;
  sourceId: string;
  amount: number;
  label: string;
  dateKey: string;
  createdAt?: unknown;
}

export interface RewardItem {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  costXp: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RedemptionRecord {
  id: string;
  ownerId: string;
  rewardId: string;
  rewardName: string;
  costXp: number;
  dateKey: string;
  createdAt?: unknown;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  iconKey:
    | 'footprints'
    | 'flame'
    | 'trophy'
    | 'book'
    | 'code'
    | 'repeat'
    | 'timer'
    | 'pen'
    | 'clock'
    | 'award';
  getProgress: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  completedTasks: number;
  longestStreak: number;
  currentStreak: number;
  masteredTopics: number;
  codingSessionsCount: number;
  revisionSessionsCount: number;
  focusSessionsCount: number;
  completedReflections: number;
  totalStudyHours: number;
  hasMasteredSubject: boolean;
}

export interface SubjectStats {
  subject: Subject;
  totalTopics: number;
  masteredTopics: number;
  learningTopics: number;
  practicingTopics: number;
  revisionTopics: number;
  completionPct: number;
  totalMinutes: number;
  completedTasks: number;
  pendingTasks: number;
  lastStudiedDate: string;
}

export interface LevelInfo {
  level: number;
  title: string;
  minXp: number;
  maxXp: number | null;
  progressPct: number;
  xpIntoLevel: number;
  xpForNext: number | null;
}

export interface KaizenStoreData {
  profile: UserProfile | null;
  subjects: Subject[];
  topics: Topic[];
  tasks: StudyTask[];
  sessions: StudySession[];
  reflections: DailyReflection[];
  xpEvents: XpEvent[];
  rewards: RewardItem[];
  redemptions: RedemptionRecord[];
}
