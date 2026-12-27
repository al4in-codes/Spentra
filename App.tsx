import { useState } from 'react';
import { Copy, KeyRound, Activity } from 'lucide-react';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider, useData } from './contexts/DataContext';
import { CosmicBackground } from './components/CosmicBackground';
import { ScrollProgressRail } from './components/ScrollReveal';
import { Layout } from './components/Layout';
import { ToastStack } from './components/ToastStack';
import { TransactionModal } from './components/TransactionModal';
import { Modal } from './components/Modal';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DailyBudgetPage } from './pages/DailyBudgetPage';
import { GoalsPage } from './pages/GoalsPage';
import { ScorePage } from './pages/ScorePage';
import { CalendarPage } from './pages/CalendarPage';
import { SettingsPage } from './pages/SettingsPage';
import { PageId, Transaction } from './types';

function AppShell() {
  const { loading, user, pendingRecoveryKey, clearRecoveryKey } = useAuth();
  const { pushToast } = useData();
  const [page, setPage] = useState<PageId>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const openNewTx = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  if (loading) {
    return (
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-4">
        <div
          className="w-14 h-14 flex items-center justify-center border-2"
          style={{ backgroundColor: '#25D162', borderColor: 'var(--border)', color: '#1D1D1D', boxShadow: '5px 5px 0px var(--border)' }}
        >
          <Activity size={28} strokeWidth={3} />
        </div>
        <div className="font-mono-num text-xs uppercase tracking-[0.22em]">Initializing Spentra Vault...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <>
      <Layout page={page} setPage={setPage} onOpenNewTx={openNewTx}>
        {page === 'dashboard' && <DashboardPage onOpenNewTx={openNewTx} setPage={setPage} />}
        {page === 'transactions' && <TransactionsPage onOpenNewTx={openNewTx} onEditTx={openEditTx} />}
        {page === 'analytics' && <AnalyticsPage />}
        {page === 'budget' && <DailyBudgetPage />}
        {page === 'goals' && <GoalsPage />}
        {page === 'score' && <ScorePage />}
        {page === 'calendar' && <CalendarPage />}
        {page === 'settings' && <SettingsPage />}
      </Layout>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        editing={editingTx}
      />

      <Modal
        open={Boolean(pendingRecoveryKey)}
        onClose={clearRecoveryKey}
        title="Save Your Recovery Key"
        subtitle="Displayed once. Needed if you ever use Forgot Password on this single-account vault."
      >
        <div className="space-y-4">
          <div
            className="p-4 border-2 font-mono-num text-lg font-bold flex items-center justify-between gap-3"
            style={{ borderColor: '#25D162', color: '#25D162', backgroundColor: 'var(--bg)' }}
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound size={18} />
              {pendingRecoveryKey}
            </span>
            <button
              type="button"
              onClick={() => {
                if (pendingRecoveryKey) navigator.clipboard?.writeText(pendingRecoveryKey);
                pushToast({ title: 'Copied', message: 'Recovery key copied to clipboard.', kind: 'income' });
              }}
              className="brutal-btn py-1 px-2.5 text-[10px]"
            >
              <Copy size={12} /> Copy
            </button>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
            You can also rotate this key later inside Profile & Settings.
          </p>
          <div className="flex justify-end">
            <button type="button" onClick={clearRecoveryKey} className="brutal-btn brutal-btn-primary">
              I Have Saved It
            </button>
          </div>
        </div>
      </Modal>

      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <ScrollProgressRail />
          <CosmicBackground />
          <AppShell />
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
