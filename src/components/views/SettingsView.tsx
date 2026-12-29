import React, { useEffect, useState } from 'react';
import { Download, LogOut, Moon, Save, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { useKaizen } from '../../context/KaizenContext';
import { updateProfileSettings } from '../../lib/firestoreService';
import { formatMinutes } from '../../lib/utils';
import {
  Button,
  Card,
  FieldLabel,
  Input,
  ProgressBar,
} from '../ui/Primitives';

export function SettingsView() {
  const {
    user,
    profile,
    todayStudyMinutes,
    weeklyReport,
    monthlyReport,
    totalMasteredTopics,
    sessions,
    tasks,
    toggleTheme,
    exportBackupJson,
    logout,
  } = useKaizen();

  const [displayName, setDisplayName] = useState('');
  const [dailyHours, setDailyHours] = useState('3');
  const [minStreakMins, setMinStreakMins] = useState('30');
  const [weeklyHours, setWeeklyHours] = useState('21');
  const [monthlyHours, setMonthlyHours] = useState('90');
  const [topicGoal, setTopicGoal] = useState('20');
  const [codingGoal, setCodingGoal] = useState('30');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setDailyHours(String(Number((profile.dailyTargetMinutes / 60).toFixed(2))));
    setMinStreakMins(String(profile.dailyMinStreakMinutes));
    setWeeklyHours(String(Number((profile.weeklyTargetMinutes / 60).toFixed(1))));
    setMonthlyHours(String(Number((profile.monthlyTargetMinutes / 60).toFixed(1))));
    setTopicGoal(String(profile.topicMasteryGoal));
    setCodingGoal(String(profile.codingExerciseGoal));
  }, [profile]);

  const codingCount =
    sessions.filter((s) => s.confirmed && s.sessionType === 'Coding').length +
    tasks.filter((t) => t.completed && t.taskType === 'Coding').length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await updateProfileSettings(user.uid, {
        displayName,
        dailyTargetMinutes: (Number(dailyHours) || 3) * 60,
        dailyMinStreakMinutes: Number(minStreakMins) || 30,
        weeklyTargetMinutes: (Number(weeklyHours) || 21) * 60,
        monthlyTargetMinutes: (Number(monthlyHours) || 90) * 60,
        topicMasteryGoal: Number(topicGoal) || 20,
        codingExerciseGoal: Number(codingGoal) || 30,
      });
      toast.success('Personal goals and settings saved');
    } finally {
      setSaving(false);
    }
  };

  const goalBars = [
    {
      label: 'Daily study target',
      current: formatMinutes(todayStudyMinutes),
      target: formatMinutes(profile?.dailyTargetMinutes || 180),
      pct: Math.round((todayStudyMinutes / Math.max(1, profile?.dailyTargetMinutes || 180)) * 100),
      bar: 'bg-violet-500',
    },
    {
      label: 'Weekly study target',
      current: formatMinutes(weeklyReport.totalMinutes),
      target: formatMinutes(profile?.weeklyTargetMinutes || 1260),
      pct: Math.round((weeklyReport.totalMinutes / Math.max(1, profile?.weeklyTargetMinutes || 1260)) * 100),
      bar: 'bg-blue-500',
    },
    {
      label: 'Monthly study target',
      current: formatMinutes(monthlyReport.monthMinutes),
      target: formatMinutes(profile?.monthlyTargetMinutes || 5400),
      pct: Math.round((monthlyReport.monthMinutes / Math.max(1, profile?.monthlyTargetMinutes || 5400)) * 100),
      bar: 'bg-emerald-500',
    },
    {
      label: 'Topics to master',
      current: String(totalMasteredTopics),
      target: String(profile?.topicMasteryGoal || 20),
      pct: Math.round((totalMasteredTopics / Math.max(1, profile?.topicMasteryGoal || 20)) * 100),
      bar: 'bg-violet-500',
    },
    {
      label: 'Coding exercises completed',
      current: String(codingCount),
      target: String(profile?.codingExerciseGoal || 30),
      pct: Math.round((codingCount / Math.max(1, profile?.codingExerciseGoal || 30)) * 100),
      bar: 'bg-cyan-500',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Settings &amp; Personal Goals
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Define sustainable targets, adjust appearance, and export backups of your learning data.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-7 p-6">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Profile &amp; study targets
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="set-name">Display name</FieldLabel>
                <Input
                  id="set-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={100}
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-email">Account email (private)</FieldLabel>
                <Input id="set-email" value={profile?.email || ''} disabled />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="set-daily">Daily target (hours)</FieldLabel>
                <Input
                  id="set-daily"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="12"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-streak">Streak minimum (minutes/day)</FieldLabel>
                <Input
                  id="set-streak"
                  type="number"
                  min="10"
                  max="360"
                  value={minStreakMins}
                  onChange={(e) => setMinStreakMins(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="set-weekly">Weekly target (hours)</FieldLabel>
                <Input
                  id="set-weekly"
                  type="number"
                  step="0.5"
                  min="1"
                  max="84"
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-monthly">Monthly target (hours)</FieldLabel>
                <Input
                  id="set-monthly"
                  type="number"
                  step="1"
                  min="2"
                  max="360"
                  value={monthlyHours}
                  onChange={(e) => setMonthlyHours(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="set-topics">Topic mastery goal</FieldLabel>
                <Input
                  id="set-topics"
                  type="number"
                  min="1"
                  max="500"
                  value={topicGoal}
                  onChange={(e) => setTopicGoal(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-coding">Coding exercises goal</FieldLabel>
                <Input
                  id="set-coding"
                  type="number"
                  min="1"
                  max="500"
                  value={codingGoal}
                  onChange={(e) => setCodingGoal(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                <span>{saving ? 'Saving...' : 'Save targets'}</span>
              </Button>
            </div>
          </form>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Current goal progress
            </h2>
            <div className="space-y-4">
              {goalBars.map((g) => (
                <div key={g.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-600 dark:text-zinc-400">{g.label}</span>
                    <span className="font-mono text-zinc-900 tabular-nums dark:text-zinc-100">
                      {g.current} / {g.target} ({Math.min(100, g.pct)}%)
                    </span>
                  </div>
                  <ProgressBar value={g.pct} barClassName={g.bar} heightClass="h-1.5" />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Appearance &amp; data
            </h2>
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Interface theme ({profile?.theme === 'light' ? 'Light' : 'Dark'})
              </div>
              <Button size="sm" variant="secondary" onClick={() => void toggleTheme()}>
                {profile?.theme === 'light' ? (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>Switch to dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>Switch to light</span>
                  </>
                )}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4 dark:border-white/[0.06]">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Export full JSON backup of all learning records
              </div>
              <Button size="sm" variant="secondary" onClick={exportBackupJson}>
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4 dark:border-white/[0.06]">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Sign out of your private workspace
              </div>
              <Button size="sm" variant="danger" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
