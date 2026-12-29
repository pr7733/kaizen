import type {
  AccentColor,
  AchievementDefinition,
  ProficiencyLevel,
  TopicStatus,
  XpSourceType,
} from '../types/kaizen';

export const XP_VALUES: Record<XpSourceType, number> = {
  task: 20,
  focus_session: 15,
  revision_session: 15,
  reflection: 10,
  topic_mastered: 50,
  streak_7: 100,
  weekly_goal: 75,
};

export const LEVEL_TABLE = [
  { level: 1, title: 'Beginner', minXp: 0 },
  { level: 2, title: 'Explorer', minXp: 150 },
  { level: 3, title: 'Learner', minXp: 400 },
  { level: 4, title: 'Practitioner', minXp: 800 },
  { level: 5, title: 'Developer', minXp: 1400 },
  { level: 6, title: 'Engineer', minXp: 2200 },
  { level: 7, title: 'Specialist', minXp: 3200 },
  { level: 8, title: 'Expert', minXp: 4500 },
  { level: 9, title: 'Master', minXp: 6200 },
  { level: 10, title: 'Elite Engineer', minXp: 8500 },
] as const;

export const MOTIVATIONAL_LINES = [
  'Become 1% better every day. Consistency compounds faster than intensity.',
  'Small focused sessions build extraordinary engineering fluency.',
  'Depth over speed. Understand one concept so well you can build it from scratch.',
  'Progress is measured in completed reps, not perfect days.',
  'Show up for your future self today—even thirty focused minutes count.',
  'Reflect honestly, fix one bottleneck, and move forward stronger tomorrow.',
];

export const TOPIC_STATUSES: TopicStatus[] = [
  'Not Started',
  'Learning',
  'Practicing',
  'Revision Required',
  'Mastered',
];

export const PROFICIENCY_LEVELS: ProficiencyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Master',
];

export const ACCENT_COLORS: Record<
  AccentColor,
  { label: string; hex: string; bgSoft: string; text: string; bar: string }
> = {
  violet: {
    label: 'Violet',
    hex: '#8B5CF6',
    bgSoft: 'bg-violet-500/12',
    text: 'text-violet-400',
    bar: 'bg-violet-500',
  },
  blue: {
    label: 'Blue',
    hex: '#3B82F6',
    bgSoft: 'bg-blue-500/12',
    text: 'text-blue-400',
    bar: 'bg-blue-500',
  },
  emerald: {
    label: 'Emerald',
    hex: '#10B981',
    bgSoft: 'bg-emerald-500/12',
    text: 'text-emerald-400',
    bar: 'bg-emerald-500',
  },
  amber: {
    label: 'Amber',
    hex: '#F59E0B',
    bgSoft: 'bg-amber-500/12',
    text: 'text-amber-400',
    bar: 'bg-amber-500',
  },
  cyan: {
    label: 'Cyan',
    hex: '#06B6D4',
    bgSoft: 'bg-cyan-500/12',
    text: 'text-cyan-400',
    bar: 'bg-cyan-500',
  },
  rose: {
    label: 'Rose',
    hex: '#F43F5E',
    bgSoft: 'bg-rose-500/12',
    text: 'text-rose-400',
    bar: 'bg-rose-500',
  },
};

export interface StarterSubject {
  id: string;
  name: string;
  description: string;
  accentColor: AccentColor;
  goalTopics: number;
  suggestedTopics: string[];
}

export const STARTER_SUBJECTS: StarterSubject[] = [
  {
    id: 'subj_python',
    name: 'Python Programming',
    description: 'Core Python fluency, data structures, OOP, async I/O, typing, and clean software design.',
    accentColor: 'blue',
    goalTopics: 8,
    suggestedTopics: [
      'Data Structures & Comprehensions',
      'Functions, Decorators & Generators',
      'Object-Oriented Programming',
      'Type Hints & Pydantic',
      'Concurrency & Asyncio',
      'Testing with Pytest',
    ],
  },
  {
    id: 'subj_ml',
    name: 'Machine Learning',
    description: 'Supervised and unsupervised algorithms, feature engineering, regularization, and evaluation math.',
    accentColor: 'violet',
    goalTopics: 8,
    suggestedTopics: [
      'Linear & Logistic Regression',
      'Bias-Variance Tradeoff',
      'Decision Trees & Random Forests',
      'Gradient Boosting & XGBoost',
      'Feature Engineering & Scaling',
      'Cross-Validation & Metrics',
    ],
  },
  {
    id: 'subj_pytorch',
    name: 'Deep Learning with PyTorch',
    description: 'Tensors, autograd, custom neural architectures, CNNs, sequence models, and transformers.',
    accentColor: 'emerald',
    goalTopics: 6,
    suggestedTopics: [
      'Tensor Operations',
      'Autograd',
      'Linear Regression',
      'CNN',
      'RNN and LSTM',
      'Transformers',
    ],
  },
  {
    id: 'subj_langchain',
    name: 'LangChain and LangGraph',
    description: 'Composable LLM chains, stateful multi-step graphs, tool calling, memory, and orchestration.',
    accentColor: 'cyan',
    goalTopics: 6,
    suggestedTopics: [
      'LCEL & Runnable Pipelines',
      'Structured Outputs & Tool Calling',
      'LangGraph State & Nodes',
      'Conditional Edges & Cycles',
      'Checkpointing & Human-in-the-Loop',
      'Multi-Agent Graph Orchestration',
    ],
  },
  {
    id: 'subj_rag_agents',
    name: 'RAG and AI Agents',
    description: 'Chunking, embeddings, hybrid retrieval, reranking, citation grounding, and autonomous agent loops.',
    accentColor: 'violet',
    goalTopics: 6,
    suggestedTopics: [
      'Document Chunking Strategies',
      'Embeddings & Vector Databases',
      'Hybrid Search & Reranking',
      'Query Transformation & HyDE',
      'Agent Planning & ReAct Loop',
      'Hallucination Guardrails',
    ],
  },
  {
    id: 'subj_mcp',
    name: 'MCP',
    description: 'Model Context Protocol architecture, servers, clients, tool schemas, resources, and transport layers.',
    accentColor: 'amber',
    goalTopics: 5,
    suggestedTopics: [
      'MCP Architecture & Lifecycle',
      'Building MCP Tools & Schemas',
      'Resources & Prompt Templates',
      'Stdio vs Streamable HTTP Transport',
      'Security & Permission Boundaries',
    ],
  },
  {
    id: 'subj_langsmith',
    name: 'LangSmith and AI Evaluation',
    description: 'Tracing, dataset curation, offline/online LLM-as-a-judge evals, regression tests, and observability.',
    accentColor: 'emerald',
    goalTopics: 5,
    suggestedTopics: [
      'Tracing & Run Trees',
      'Evaluation Datasets & Ground Truth',
      'Deterministic & LLM-as-a-Judge Metrics',
      'Prompt Versioning & Experiments',
      'Production Monitoring & Feedback Loops',
    ],
  },
  {
    id: 'subj_cuda',
    name: 'CUDA and GPU Programming',
    description: 'GPU architecture, warps, memory hierarchy, custom kernels, profiling, and inference optimization.',
    accentColor: 'rose',
    goalTopics: 6,
    suggestedTopics: [
      'GPU Architecture & Thread Hierarchy',
      'Global vs Shared Memory Coalescing',
      'Writing Custom CUDA Kernels',
      'Triton Basics & Kernel Fusion',
      'Nsight Profiling & Bottlenecks',
      'Quantization & Tensor Cores',
    ],
  },
  {
    id: 'subj_sklearn',
    name: 'Scikit-learn',
    description: 'Production-ready ML pipelines, ColumnTransformers, hyperparameter tuning, and ensemble modeling.',
    accentColor: 'blue',
    goalTopics: 5,
    suggestedTopics: [
      'Pipelines & ColumnTransformer',
      'Preprocessing & Imputation',
      'GridSearchCV & RandomizedSearchCV',
      'Clustering & Dimensionality Reduction',
      'Model Persistence & Calibration',
    ],
  },
  {
    id: 'subj_projects',
    name: 'AI Engineering Projects',
    description: 'End-to-end shipped engineering builds combining APIs, evaluation suites, latency budgets, and UI.',
    accentColor: 'amber',
    goalTopics: 5,
    suggestedTopics: [
      'Production RAG Knowledge Assistant',
      'Multi-Step Research Agent',
      'Custom MCP Developer Server',
      'Automated Eval Harness Pipeline',
      'Benchmarked Fine-Tuning Workflow',
    ],
  },
];

export const STARTER_REWARDS = [
  {
    id: 'rew_movie',
    name: 'Enjoy a movie',
    description: 'Guilt-free cinema or streaming night after putting in consistent engineering hours.',
    costXp: 500,
  },
  {
    id: 'rew_break',
    name: 'Take a relaxing break',
    description: 'Unplug completely for an afternoon—coffee walk, hobby, or game session.',
    costXp: 750,
  },
  {
    id: 'rew_buy',
    name: 'Buy something I like',
    description: 'Treat yourself to a book, desk upgrade, gadget, or favorite meal.',
    costXp: 1000,
  },
  {
    id: 'rew_dayoff',
    name: 'Take a special day off',
    description: 'Full guilt-free recharge day dedicated to rest and reset.',
    costXp: 1500,
  },
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Complete your first study task.',
    target: 1,
    iconKey: 'footprints',
    getProgress: (ctx) => Math.min(ctx.completedTasks, 1),
  },
  {
    id: 'consistent_learner',
    title: 'Consistent Learner',
    description: 'Study 3 consecutive days.',
    target: 3,
    iconKey: 'flame',
    getProgress: (ctx) => Math.min(ctx.longestStreak, 3),
  },
  {
    id: 'one_week_warrior',
    title: 'One Week Warrior',
    description: 'Maintain a 7-day streak.',
    target: 7,
    iconKey: 'trophy',
    getProgress: (ctx) => Math.min(ctx.longestStreak, 7),
  },
  {
    id: 'knowledge_seeker',
    title: 'Knowledge Seeker',
    description: 'Master 25 topics across your subjects.',
    target: 25,
    iconKey: 'book',
    getProgress: (ctx) => Math.min(ctx.masteredTopics, 25),
  },
  {
    id: 'coding_machine',
    title: 'Coding Machine',
    description: 'Complete 50 practical coding sessions.',
    target: 50,
    iconKey: 'code',
    getProgress: (ctx) => Math.min(ctx.codingSessionsCount, 50),
  },
  {
    id: 'revision_master',
    title: 'Revision Master',
    description: 'Complete 20 revision sessions.',
    target: 20,
    iconKey: 'repeat',
    getProgress: (ctx) => Math.min(ctx.revisionSessionsCount, 20),
  },
  {
    id: 'deep_focus',
    title: 'Deep Focus',
    description: 'Complete 10 confirmed focus sessions.',
    target: 10,
    iconKey: 'timer',
    getProgress: (ctx) => Math.min(ctx.focusSessionsCount, 10),
  },
  {
    id: 'kaizen_champion',
    title: 'Kaizen Champion',
    description: 'Complete 30 daily reflections.',
    target: 30,
    iconKey: 'pen',
    getProgress: (ctx) => Math.min(ctx.completedReflections, 30),
  },
  {
    id: 'century_club',
    title: 'Century Club',
    description: 'Complete 100 confirmed study hours.',
    target: 100,
    iconKey: 'clock',
    getProgress: (ctx) => Math.min(Math.floor(ctx.totalStudyHours), 100),
  },
  {
    id: 'subject_master',
    title: 'Subject Master',
    description: 'Master every topic inside at least one subject.',
    target: 1,
    iconKey: 'award',
    getProgress: (ctx) => (ctx.hasMasteredSubject ? 1 : 0),
  },
];
