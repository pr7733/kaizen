/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Toaster } from 'sonner';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { AchievementsView } from './components/views/AchievementsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { DashboardView } from './components/views/DashboardView';
import { FocusTimerView } from './components/views/FocusTimerView';
import { KaizenLogView } from './components/views/KaizenLogView';
import { LearningView } from './components/views/LearningView';
import { SettingsView } from './components/views/SettingsView';
import { TasksView } from './components/views/TasksView';
import { KaizenProvider, useKaizen } from './context/KaizenContext';

function KaizenAppContent() {
  const { authReady, user, dataLoading, activeView, profile } = useKaizen();

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <div className="text-sm">Loading KaizenOS...</div>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  if (dataLoading && !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <div className="text-sm">Syncing your learning workspace...</div>
      </div>
    );
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'learning':
        return <LearningView />;
      case 'tasks':
        return <TasksView />;
      case 'timer':
        return <FocusTimerView />;
      case 'kaizen':
        return <KaizenLogView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'achievements':
        return <AchievementsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderView()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <KaizenProvider>
        <KaizenAppContent />
        <Toaster
          position="bottom-right"
          richColors
          theme="dark"
          toastOptions={{
            className: 'font-sans',
          }}
        />
      </KaizenProvider>
    </ErrorBoundary>
  );
}
