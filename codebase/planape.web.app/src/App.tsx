import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { syncPendingQueue } from '@/lib/sync';
import { LoginPage } from '@/pages/LoginPage';
import { ModulePlaceholderPage } from '@/pages/ModulePlaceholderPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TasksPage } from '@/pages/TasksPage';
import { TermsPage } from '@/pages/TermsPage';
import { useThemeStore } from '@/store/themeStore';

const queryClient = new QueryClient();

export function App() {
  const applyThemeToDom = useThemeStore((s) => s.applyThemeToDom);

  useEffect(() => {
    applyThemeToDom();
    const onOnline = () => void syncPendingQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [applyThemeToDom]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<TasksPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route
              path="/planner"
              element={
                <ModulePlaceholderPage
                  title="Planner & Reminders"
                  phase="Phase 2"
                  summary="Day/Week calendar view, recurring tasks, and FCM Web Push reminders."
                />
              }
            />
            <Route
              path="/habits"
              element={
                <ModulePlaceholderPage
                  title="Habits & Consistency Heatmap"
                  phase="Phase 3"
                  summary="One-tap daily routines and GitHub-style streak heatmap."
                />
              }
            />
            <Route
              path="/finance"
              element={
                <ModulePlaceholderPage
                  title="Finance Unified Cashbook"
                  phase="Phase 4"
                  summary="3-tap INR income/expense logging, UPI/Bank tags, category budgets, and CSV export."
                />
              }
            />
            <Route
              path="/dashboard"
              element={
                <ModulePlaceholderPage
                  title="Analytics Dashboard"
                  phase="Phase 4"
                  summary="Income vs Expense bar charts, Category donut, Savings trend, and Task velocity."
                />
              }
            />
            <Route
              path="/rewards"
              element={
                <ModulePlaceholderPage
                  title="Rewards & Skin Store"
                  phase="Phase 5"
                  summary="Unlock UI skins, flashy task labels, streak freezes, and shareable progress cards."
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-center" />
    </QueryClientProvider>
  );
}

export default App;
