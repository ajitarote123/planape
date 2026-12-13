import { Suspense, lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { useAutoSync } from '@/hooks/useSync';
import { useThemeStore } from '@/store/themeStore';

const TodayPage = lazy(() =>
  import('@/pages/TodayPage').then((m) => ({ default: m.TodayPage })),
);
const HabitsPage = lazy(() =>
  import('@/pages/HabitsPage').then((m) => ({ default: m.HabitsPage })),
);
const MoneyPage = lazy(() =>
  import('@/pages/MoneyPage').then((m) => ({ default: m.MoneyPage })),
);
const ProgressPage = lazy(() =>
  import('@/pages/ProgressPage').then((m) => ({ default: m.ProgressPage })),
);
const PublicProfilePage = lazy(() =>
  import('@/pages/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage })),
);
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const PrivacyPage = lazy(() =>
  import('@/pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('@/pages/TermsPage').then((m) => ({ default: m.TermsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function PageFallback() {
  return (
    <div className="mx-auto max-w-2xl card-tactile p-6 text-center text-xs font-bold text-text-muted">
      Loading PlanApe...
    </div>
  );
}

function AtHandleRoute() {
  const { handle } = useParams<{ handle: string }>();
  if (handle && handle.startsWith('@') && handle.length > 1) {
    return <PublicProfilePage />;
  }
  return <Navigate to="/" replace />;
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
                <Route path="/" element={<TodayPage />} />
                <Route path="/habits" element={<HabitsPage />} />
                <Route path="/money" element={<MoneyPage />} />
                <Route path="/progress" element={<ProgressPage />} />
                <Route path="/u/:handle" element={<PublicProfilePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/planner" element={<Navigate to="/" replace />} />
                <Route path="/finance" element={<Navigate to="/money" replace />} />
                <Route path="/dashboard" element={<Navigate to="/progress" replace />} />
                <Route path="/rewards" element={<Navigate to="/progress?tab=quests" replace />} />
                <Route path="/:handle" element={<AtHandleRoute />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              borderRadius: '16px',
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              fontSize: '13px',
              fontWeight: 700,
            },
          }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
