import { useApp } from './context/contexts.js';
import { AppProvider } from './context/AppContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { useRouter } from './hooks/useRouter.js';
import { CompatibilityScreen } from './components/common/CompatibilityScreen.jsx';
import { ErrorBoundary } from './components/common/ErrorBoundary.jsx';
import { LoadingState } from './components/common/LoadingState.jsx';
import { ToastHost } from './components/common/ToastHost.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { AnalyticsPage } from './pages/AnalyticsPage.jsx';
import { BackupRestorePage } from './pages/BackupRestorePage.jsx';
import { BudgetsPage } from './pages/BudgetsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ExpensesPage } from './pages/ExpensesPage.jsx';
import { IncomePage } from './pages/IncomePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function Workspace() {
  const { status, initError, settings, retryInit } = useApp();
  const { activeRoute, navigate, routes } = useRouter();

  if (status === 'loading') {
    return (
      <ThemeProvider initialTheme={settings?.theme}>
        <main className="compat-screen">
          <LoadingState message="Initializing local SQLite & OPFS ledger…" />
        </main>
      </ThemeProvider>
    );
  }

  if (status === 'error') {
    return (
      <ThemeProvider initialTheme={settings?.theme}>
        <CompatibilityScreen error={initError} onRetry={retryInit} />
      </ThemeProvider>
    );
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage onNavigate={navigate} />;
      case 'income':
        return <IncomePage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'budgets':
        return <BudgetsPage />;
      case 'backup':
        return <BackupRestorePage />;
      case 'settings':
        return <SettingsPage onNavigate={navigate} />;
      default:
        return <DashboardPage onNavigate={navigate} />;
    }
  };

  return (
    <ThemeProvider initialTheme={settings?.theme}>
      <AppShell routes={routes} activeRoute={activeRoute} onNavigate={navigate}>
        {renderPage()}
      </AppShell>
      <ToastHost />
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Workspace />
      </AppProvider>
    </ErrorBoundary>
  );
}
