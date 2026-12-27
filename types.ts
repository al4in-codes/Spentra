export type TransactionType = 'expense' | 'income' | 'refund' | 'reimbursement' | 'transfer';

export type PageId =
  | 'dashboard'
  | 'transactions'
  | 'analytics'
  | 'budget'
  | 'goals'
  | 'score'
  | 'calendar'
  | 'settings';

export interface NotificationPrefs {
  morning: boolean;
  expense: boolean;
  warningPct: number;
  overspend: boolean;
  night: boolean;
  largeAmount: number;
  duplicate: boolean;
  unusual: boolean;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  monthlyIncome: number;
  dailyBudget: number;
  currency: string;
  carryForward: boolean;
  theme: 'dark' | 'light';
  notifications: NotificationPrefs;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: number;
  merchant: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: string;
  accountLabel: string;
  reference: string;
  notes: string;
  txDate: string;
  txTime: string;
  status: string;
  autoCategorized: boolean;
  createdAt: string;
}

export interface BudgetCycle {
  id: number;
  startDate: string;
  endDate: string;
  monthlyIncome: number;
  extraIncome?: number;
  effectiveMonthlyPool?: number;
  dailyBudget: number;
  carryForwardEnabled: boolean;
  status: 'active' | 'completed';
  dayIndex: number;
  daysRemaining: number;
  totalSpent?: number;
  remaining?: number;
  txCount?: number;
}

export interface CycleMetrics {
  cycle: BudgetCycle;
  today: string;
  totalSpent: number;
  todaySpent: number;
  todayAllowance: number;
  carryForwardDelta: number;
  todayRemaining: number;
  monthlyRemaining: number;
  savingsPct: number;
  todayTxCount: number;
  cycleTxCount: number;
}

export interface ScoreFactor {
  key: string;
  label: string;
  earned: number;
  max: number;
}

export interface DayScore {
  date: string;
  score: number | null;
  rating: string;
  spent: number;
  essentialSpent: number;
  discretionarySpent: number;
  dailyBudget: number;
  factors: ScoreFactor[];
  recommendations: string[];
}

export interface ScoreSummary {
  hasData: boolean;
  daily: DayScore;
  weekly: { score: number; rating: string } | null;
  monthly: { score: number; rating: string } | null;
  history: DayScore[];
}

export interface StreakBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  noSpendDaysThisCycle: number;
  badges: StreakBadge[];
}

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  kind: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardData {
  metrics: CycleMetrics;
  score: {
    hasData: boolean;
    daily: DayScore;
    weekly: { score: number; rating: string } | null;
    monthly: { score: number; rating: string } | null;
  };
  categoryBreakdown: { category: string; amount: number }[];
  dailyTrend: { date: string; label: string; spent: number; income: number; budget: number }[];
  recentTransactions: Transaction[];
  unreadNotifications: number;
  totalTransactions: number;
  streak: StreakInfo;
}

export interface SavingsGoal {
  id: number;
  name: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  createdAt: string;
  contributions?: { id: number; amount: number; note: string; createdAt: string }[];
}

export interface CalendarEvent {
  id: number;
  title: string;
  eventType: 'bill' | 'rent' | 'emi' | 'recurring' | 'goal';
  amount: number;
  dueDate: string;
  recurring: 'none' | 'monthly' | 'weekly';
  category: string;
  paid: boolean;
  notes: string;
}
