import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  Menu,
  Moon,
  NotebookPen,
  Settings,
  Sun,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { useKaizen } from '../context/KaizenContext';
import { cn } from '../lib/utils';
import type { AppView } from '../types/kaizen';
import { BrandLogo, Button, ProgressBar } from './ui/Primitives';

interface NavItem {
  id: AppView;
  label: string;
  icon: React.FC<{ className?: string }>;
  group: 'Workspace' | 'Insights' | 'System';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'learning', label: 'My Learning', icon: BookOpen, group: 'Workspace' },
  { id: 'tasks', label: 'Daily Tasks', icon: CheckSquare, group: 'Workspace' },
  { id: 'timer', label: 'Focus Timer', icon: Timer, group: 'Workspace' },
  { id: 'kaizen', label: 'Kaizen Log', icon: NotebookPen, group: 'Insights' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'Insights' },
  { id: 'achievements', label: 'Achievements', icon: Trophy, group: 'Insights' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  learning: 'My Learning',
  tasks: 'Daily Tasks',
  timer: 'Focus Timer',
  kaizen: 'Kaizen Reflection Log',
  analytics: 'Analytics & Reports',
  achievements: 'Achievements & Reward Shop',
  settings: 'Settings & Goals',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeView,
    setActiveView,
    levelInfo,
    totalEarnedXp,
    currentStreak,
    profile,
    toggleTheme,
    levelUpInfo,
    dismissLevelUp,
    launchFocus,
    subjects,
  } = useKaizen();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (id: AppView) => {
    setActiveView(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex w-full items-center gap-2.5 px-2 py-1 text-left cursor-pointer"
        >
          <BrandLogo />
          <span className="font-display text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap">
            KaizenOS
          </span>
        </button>

        {/* Nav Groups */}
        <nav className="space-y-5" aria-label="Main navigation">
          {(['Workspace', 'Insights', 'System'] as const).map((group) => (
            <div key={group} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-500">
                {group}
              </div>
              {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'bg-violet-600/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        active ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-400 dark:text-zinc-500'
                      )}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Level Summary Card */}
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-white/[0.06] dark:bg-[#0B0B0F]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Level {levelInfo.level} · {levelInfo.title}
            </div>
            <div className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {totalEarnedXp.toLocaleString()} XP
              {levelInfo.xpForNext !== null ? ` · ${levelInfo.xpForNext} to next` : ' · Max level'}
            </div>
          </div>
          <Award className="h-4 w-4 shrink-0 text-violet-500" />
        </div>
        <ProgressBar
          value={levelInfo.progressPct}
          heightClass="h-1.5"
          barClassName="bg-gradient-to-r from-violet-500 via-blue-500 to-emerald-500"
        />
        <div className="flex items-center justify-between text-[11px] text-zinc-500">
          <span className="tabular-nums">Streak: {currentStreak}d</span>
          <button
            type="button"
            onClick={() => void toggleTheme()}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            aria-label="Toggle theme"
          >
            {profile?.theme === 'light' ? (
              <>
                <Moon className="h-3 w-3" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="h-3 w-3" />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-zinc-200 bg-white dark:border-white/[0.06] dark:bg-[#0D0D11] lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-64 border-r border-zinc-200 bg-white dark:border-white/[0.06] dark:bg-[#0D0D11]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-end px-4 pt-3">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="h-[calc(100%-48px)]">{renderSidebarContent()}</div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="lg:pl-60">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-zinc-200/90 bg-white/85 px-4 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#09090B]/85 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="truncate text-sm font-medium text-zinc-500 dark:text-zinc-400">
              <span className="hidden sm:inline">KaizenOS</span>
              <span className="hidden sm:inline mx-2 text-zinc-300 dark:text-zinc-700">/</span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
              <span className="font-medium text-zinc-900 dark:text-zinc-200">
                Lv.{levelInfo.level}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-violet-600 dark:text-violet-400">
                {totalEarnedXp.toLocaleString()} XP
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => {
                if (activeView === 'timer') return;
                launchFocus({
                  subjectId: subjects[0]?.id || '',
                  topicId: '',
                  taskId: '',
                  mode: 'Focus',
                });
              }}
            >
              <Timer className="h-3.5 w-3.5" />
              <span>Start Focus</span>
            </Button>
          </div>
        </header>

        {/* Main View Content */}
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Animated Level-Up Celebration Overlay */}
      <AnimatePresence>
        {levelUpInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={dismissLevelUp}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm rounded-2xl border border-violet-500/40 bg-[#121218] p-7 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600/30 via-blue-600/20 to-emerald-500/25 border border-violet-500/40">
                <Trophy className="h-7 w-7 text-violet-300" />
              </div>
              <div className="text-xs font-medium text-emerald-400">Milestone reached</div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Level {levelUpInfo.level}: {levelUpInfo.title}
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Your consistent daily reps just unlocked a new engineering rank. Keep compounding.
              </p>
              <Button className="mt-6 w-full" onClick={dismissLevelUp}>
                Continue learning
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
