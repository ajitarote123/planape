import { Suspense, lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { useAutoSync } from '@/hooks/useSync';
import { LoginPage } from '@/pages/LoginPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TasksPage } from '@/pages/TasksPage';
import { TermsPage } from '@/pages/TermsPage';
import { useThemeStore } from '@/store/themeStore';

const PlannerPage = lazy(() => import('@/pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const HabitsPage = lazy(() => import('@/pages/HabitsPage').then((m) => ({ default: m.HabitsPage })));
const FinancePage = lazy(() => import('@/pages/FinancePage').then((m) => ({ default: m.FinancePage })));
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const RewardsPage = lazy(() => import('@/pages/RewardsPage').then((m) => ({ default: m.RewardsPage })));

const queryClient = new QueryClient();

function PageFallback() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-bg-card p-6 text-center text-xs text-text-muted">
      Loading module...
    </div>
  );
}

export function App() {
  const applyThemeToDom = useThemeStore((s) => s.applyThemeToDom);
  useAutoSync();

  useEffect(() => {
    applyThemeToDom();
  }, [applyThemeToDom]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<TasksPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/planner" element={<PlannerPage />} />
                <Route path="/habits" element={<HabitsPage />} />
                <Route path="/finance" element={<FinancePage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/rewards" element={<RewardsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="bottom-center" />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
