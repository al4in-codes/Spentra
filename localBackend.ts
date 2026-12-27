import { EXPENSE_CATEGORIES } from './utils/format';

const DB_KEY = 'spentra_local_db_v1';

const ESSENTIAL_CATEGORIES = new Set([
  'Groceries',
  'Healthcare',
  'Education',
  'Bills & Utilities',
  'Transportation',
]);

const BUILTIN_RULES = [
  { keywords: ['swiggy', 'zomato', 'starbucks', 'cafe', 'coffee', 'mcdonald', 'kfc', 'domino', 'pizza', 'burger', 'restaurant', 'dining', 'bakery', 'tea', 'chai'], category: 'Food & Dining' },
  { keywords: ['blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'grocery', 'supermarket', 'fresh', 'vegetables', 'milk', 'dairy'], category: 'Groceries' },
  { keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'mall', 'decathlon', 'croma', 'reliance digital', 'ikea'], category: 'Shopping' },
  { keywords: ['uber', 'ola', 'rapido', 'metro', 'petrol', 'diesel', 'fuel', 'parking', 'toll', 'fastag', 'auto', 'cab'], category: 'Transportation' },
  { keywords: ['bookmyshow', 'pvr', 'inox', 'cinema', 'movie', 'gaming', 'steam', 'playstation', 'concert', 'bowling'], category: 'Entertainment' },
  { keywords: ['netflix', 'spotify', 'hotstar', 'prime video', 'youtube premium', 'icloud', 'notion', 'chatgpt', 'subscription', 'membership', 'gym'], category: 'Subscriptions' },
  { keywords: ['apollo', 'pharmeasy', '1mg', 'hospital', 'clinic', 'doctor', 'pharmacy', 'medical', 'dental', 'lab', 'health'], category: 'Healthcare' },
  { keywords: ['udemy', 'coursera', 'college', 'school', 'tuition', 'books', 'exam', 'course', 'education', 'university'], category: 'Education' },
  { keywords: ['electricity', 'bescom', 'water', 'gas', 'broadband', 'airtel', 'jio', 'vi ', 'recharge', 'bill', 'rent', 'wifi', 'internet', 'emi'], category: 'Bills & Utilities' },
  { keywords: ['indigo', 'air india', 'irctc', 'makemytrip', 'goibibo', 'hotel', 'airbnb', 'flight', 'train', 'bus', 'redbus', 'travel'], category: 'Travel' },
];

interface StoredState {
  nextId: number;
  user: any | null;
  sessions: { tokenHash: string; rememberMe: boolean; expiresAt: string }[];
  cycles: any[];
  transactions: any[];
  categoryRules: { merchantKey: string; category: string; updatedAt: string }[];
  goals: any[];
  calendarEvents: any[];
  notifications: any[];
}

function emptyState(): StoredState {
  return {
    nextId: 1,
    user: null,
    sessions: [],
    cycles: [],
    transactions: [],
    categoryRules: [],
    goals: [],
    calendarEvents: [],
    notifications: [],
  };
}

function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

function saveState(state: StoredState) {
  localStorage.setItem(DB_KEY, JSON.stringify(state));
}

function genId(state: StoredState): number {
  const id = state.nextId;
  state.nextId += 1;
  return id;
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  if (crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Simple non-subtle fallback (only for non-secure contexts)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
}

async function hashSecret(value: string, salt = randomHex(16)) {
  const hash = await sha256Hex(`${salt}:${value}:spentra`);
  return { hash, salt };
}

async function verifySecret(value: string, expectedHash: string, salt: string) {
  const { hash } = await hashSecret(value, salt);
  return hash === expectedHash;
}

function generateRecoveryKey() {
  return `SPT-${[0, 1, 2, 3].map(() => randomHex(2).toUpperCase()).join('-')}`;
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function nowTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function addDaysISO(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function diffDays(startStr: string, endStr: string) {
  const [y1, m1, d1] = startStr.split('-').map(Number);
  const [y2, m2, d2] = endStr.split('-').map(Number);
  return Math.floor((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000);
}

function normalizeMerchantKey(merchant: string) {
  return String(merchant || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function categorize(state: StoredState, merchant: string, type = 'expense', paymentMethod = 'UPI') {
  if (type === 'income') return 'Income';
  if (type === 'refund') return 'Refund';
  if (type === 'reimbursement') return 'Reimbursement';
  if (type === 'transfer') return 'Self Transfer';

  const key = normalizeMerchantKey(merchant);
  if (!key) return paymentMethod === 'UPI' ? 'Uncategorized UPI Payment' : 'Other Expenses';

  const sortedRules = [...state.categoryRules].sort((a, b) => b.merchantKey.length - a.merchantKey.length);
  for (const r of sortedRules) {
    if (key === r.merchantKey || key.includes(r.merchantKey) || r.merchantKey.includes(key)) {
      return r.category;
    }
  }
  for (const entry of BUILTIN_RULES) {
    for (const kw of entry.keywords) {
      if (key.includes(kw)) return entry.category;
    }
  }
  if (String(paymentMethod).toUpperCase().includes('UPI')) return 'Uncategorized UPI Payment';
  return 'Other Expenses';
}

function learnRule(state: StoredState, merchant: string, category: string) {
  const key = normalizeMerchantKey(merchant);
  if (!key || !EXPENSE_CATEGORIES.includes(category)) return;
  const idx = state.categoryRules.findIndex((r) => r.merchantKey === key);
  const entry = { merchantKey: key, category, updatedAt: new Date().toISOString() };
  if (idx >= 0) state.categoryRules[idx] = entry;
  else state.categoryRules.push(entry);
}

function getPublicUser(u: any) {
  if (!u) return null;
  return {
    id: 1,
    fullName: u.fullName,
    email: u.email,
    monthlyIncome: u.monthlyIncome,
    dailyBudget: Number((u.monthlyIncome / 30).toFixed(2)),
    currency: u.currency,
    carryForward: Boolean(u.carryForward),
    theme: u.theme || 'dark',
    notifications: { ...u.notifications },
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function ensureActiveCycle(state: StoredState) {
  const u = state.user;
  const today = todayISO();
  let active = [...state.cycles].reverse().find((c) => c.status === 'active');

  if (active && today > active.endDate) {
    active.status = 'completed';
    const nextStart = addDaysISO(active.endDate, 1);
    const start = nextStart > today ? today : diffDays(nextStart, today) >= 30 ? today : nextStart;
    active = {
      id: genId(state),
      startDate: start,
      endDate: addDaysISO(start, 29),
      monthlyIncome: u.monthlyIncome,
      dailyBudget: Number((u.monthlyIncome / 30).toFixed(2)),
      carryForwardEnabled: Boolean(u.carryForward),
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.cycles.push(active);
  }

  if (!active) {
    active = {
      id: genId(state),
      startDate: today,
      endDate: addDaysISO(today, 29),
      monthlyIncome: u.monthlyIncome,
      dailyBudget: Number((u.monthlyIncome / 30).toFixed(2)),
      carryForwardEnabled: Boolean(u.carryForward),
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    state.cycles.push(active);
  }
  return active;
}

function computeEffectiveExpense(txs: any[]) {
  let total = 0;
  for (const tx of txs) {
    if (tx.type === 'expense') total += Number(tx.amount);
    else if (tx.type === 'refund' || tx.type === 'reimbursement') total -= Number(tx.amount);
  }
  return Math.max(0, Number(total.toFixed(2)));
}

function computeCycleMetrics(state: StoredState) {
  const cycle = ensureActiveCycle(state);
  const today = todayISO();
  const cycleTx = state.transactions
    .filter((t) => t.txDate >= cycle.startDate && t.txDate <= cycle.endDate)
    .sort((a, b) => (b.txDate + b.txTime).localeCompare(a.txDate + a.txTime) || b.id - a.id);

  const todayTx = cycleTx.filter((t) => t.txDate === today);
  const extraIncome = cycleTx.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0);
  const totalSpent = computeEffectiveExpense(cycleTx);
  const todaySpent = computeEffectiveExpense(todayTx);

  const monthlyIncome = Number(cycle.monthlyIncome);
  const effectiveMonthlyPool = Number((monthlyIncome + extraIncome).toFixed(2));
  const baseDailyBudget = Number((monthlyIncome / 30).toFixed(2));
  const dayIndex = Math.min(30, Math.max(1, diffDays(cycle.startDate, today) + 1));

  let carryForwardDelta = 0;
  if (cycle.carryForwardEnabled && dayIndex > 1) {
    const priorTx = cycleTx.filter((t) => t.txDate < today);
    const priorSpent = computeEffectiveExpense(priorTx);
    carryForwardDelta = Number((baseDailyBudget * (dayIndex - 1) - priorSpent).toFixed(2));
  }

  const todayAllowance = Number(Math.max(0, baseDailyBudget + carryForwardDelta).toFixed(2));
  const todayRemaining = Number((todayAllowance - todaySpent).toFixed(2));
  const monthlyRemaining = Number((monthlyIncome - totalSpent).toFixed(2));
  const savingsPct = monthlyIncome > 0 ? Number((((monthlyIncome - totalSpent) / monthlyIncome) * 100).toFixed(1)) : 0;

  return {
    cycle: {
      id: cycle.id,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      monthlyIncome,
      extraIncome: Number(extraIncome.toFixed(2)),
      effectiveMonthlyPool,
      dailyBudget: baseDailyBudget,
      carryForwardEnabled: Boolean(cycle.carryForwardEnabled),
      status: cycle.status,
      dayIndex,
      daysRemaining: Math.max(0, 30 - dayIndex),
    },
    today,
    totalSpent,
    todaySpent,
    todayAllowance,
    carryForwardDelta,
    todayRemaining,
    monthlyRemaining,
    savingsPct,
    todayTxCount: todayTx.length,
    cycleTxCount: cycleTx.length,
  };
}

function getRatingLabel(score: number) {
  if (score >= 90) return 'Excellent Financial Discipline';
  if (score >= 75) return 'Great Financial Management';
  if (score >= 60) return 'Good, But Can Improve';
  if (score >= 40) return 'Spending Needs Attention';
  return 'Financial Habits Need Improvement';
}

function computeDayScore(dateStr: string, dayTx: any[], dailyBudget: number, monthlyRatio: number, hasDataForCycle: boolean) {
  if (!hasDataForCycle && dayTx.length === 0) {
    return {
      date: dateStr,
      score: null,
      rating: 'Awaiting Transaction Data',
      spent: 0,
      essentialSpent: 0,
      discretionarySpent: 0,
      dailyBudget,
      factors: [],
      recommendations: ['Record your first payment to activate your transparent Financial Discipline Score.'],
    };
  }

  const spent = computeEffectiveExpense(dayTx);
  const expenseOnly = dayTx.filter((t) => t.type === 'expense');
  const essentialSpent = expenseOnly
    .filter((t) => ESSENTIAL_CATEGORIES.has(t.category))
    .reduce((acc, t) => acc + Number(t.amount), 0);
  const discretionarySpent = Math.max(0, spent - essentialSpent);
  const subSpent = expenseOnly.filter((t) => t.category === 'Subscriptions').reduce((acc, t) => acc + Number(t.amount), 0);
  const impulseCount = expenseOnly.filter(
    (t) => !ESSENTIAL_CATEGORIES.has(t.category) && t.category !== 'Subscriptions' && Number(t.amount) > 0
  ).length;

  let dailyAdherence = 40;
  if (dailyBudget > 0) {
    const discRatio = discretionarySpent / dailyBudget;
    const totalRatio = spent / dailyBudget;
    if (totalRatio <= 1) dailyAdherence = 40;
    else if (discRatio <= 0.15) dailyAdherence = 36;
    else dailyAdherence = Math.max(4, Math.round(40 - (totalRatio - 1) * 45));
  }

  let monthlyAdherence = 25;
  if (monthlyRatio > 1) monthlyAdherence = Math.max(0, Math.round(25 - (monthlyRatio - 1) * 40));
  else if (monthlyRatio > 0.85) monthlyAdherence = 20;

  let discretionaryControl = 20;
  if (dailyBudget > 0) {
    const dPct = discretionarySpent / dailyBudget;
    if (dPct > 0.8) discretionaryControl = 6;
    else if (dPct > 0.6) discretionaryControl = 12;
    else if (dPct > 0.4) discretionaryControl = 16;
  }

  let impulseFactor = 15;
  if (impulseCount >= 5) impulseFactor = 5;
  else if (impulseCount >= 3) impulseFactor = 10;
  else if (impulseCount >= 2) impulseFactor = 13;

  const score = Math.max(0, Math.min(100, dailyAdherence + monthlyAdherence + discretionaryControl + impulseFactor));

  const recommendations: string[] = [];
  if (spent === 0) {
    recommendations.push('Zero recorded outflow today — keeps your monthly reserve intact.');
  } else if (spent > dailyBudget && discretionarySpent > essentialSpent) {
    recommendations.push(`Discretionary spend exceeded your daily target. Scaling non-essentials by ₹${Math.round(discretionarySpent * 0.25)} restores pace.`);
  } else if (spent > dailyBudget && essentialSpent >= discretionarySpent) {
    recommendations.push('Daily spend exceeded target primarily due to essential categories — your score was protected from harsh penalties.');
  }
  if (impulseCount >= 3) {
    recommendations.push(`${impulseCount} non-essential transactions logged today. Grouping discretionary buys helps protect your allowance.`);
  }
  if (subSpent > 0 && dailyBudget > 0 && subSpent > dailyBudget * 0.5) {
    recommendations.push('Subscription outflow took a large share of today’s allowance.');
  }
  if (recommendations.length === 0) {
    recommendations.push('Spending remained balanced and aligned with your daily allowance.');
  }

  return {
    date: dateStr,
    score,
    rating: getRatingLabel(score),
    spent: Number(spent.toFixed(2)),
    essentialSpent: Number(essentialSpent.toFixed(2)),
    discretionarySpent: Number(discretionarySpent.toFixed(2)),
    dailyBudget,
    factors: [
      { key: 'daily', label: 'Daily Budget Adherence', earned: dailyAdherence, max: 40 },
      { key: 'monthly', label: 'Monthly Cycle Pace', earned: monthlyAdherence, max: 25 },
      { key: 'discretionary', label: 'Non-Essential Control', earned: discretionaryControl, max: 20 },
      { key: 'impulse', label: 'Transaction Frequency Discipline', earned: impulseFactor, max: 15 },
    ],
    recommendations,
  };
}

function computeScoreSummary(state: StoredState) {
  const metrics = computeCycleMetrics(state);
  const { cycle, today } = metrics;
  const allTx = state.transactions
    .filter((t) => t.txDate >= cycle.startDate && t.txDate <= today)
    .sort((a, b) => a.txDate.localeCompare(b.txDate));
  const hasDataForCycle = allTx.length > 0;
  const byDate = new Map<string, any[]>();
  for (const tx of allTx) {
    if (!byDate.has(tx.txDate)) byDate.set(tx.txDate, []);
    byDate.get(tx.txDate)!.push(tx);
  }
  const expectedSoFar = cycle.dailyBudget * cycle.dayIndex;
  const monthlyRatio = expectedSoFar > 0 ? metrics.totalSpent / expectedSoFar : 0;

  const history: any[] = [];
  for (let i = 0; i < cycle.dayIndex; i++) {
    const d = addDaysISO(cycle.startDate, i);
    const dayTx = byDate.get(d) || [];
    const expectedDayRatio =
      cycle.dailyBudget * (i + 1) > 0
        ? computeEffectiveExpense(allTx.filter((t) => t.txDate <= d)) / (cycle.dailyBudget * (i + 1))
        : 0;
    if (allTx.some((t) => t.txDate <= d)) {
      history.push(computeDayScore(d, dayTx, cycle.dailyBudget, expectedDayRatio, true));
    }
  }

  const todayScoreObj = computeDayScore(today, byDate.get(today) || [], cycle.dailyBudget, monthlyRatio, hasDataForCycle);
  const validScores = history.filter((h) => h.score !== null).map((h) => h.score);
  const last7 = history.slice(-7).filter((h) => h.score !== null).map((h) => h.score);
  const weeklyScore = last7.length > 0 ? Math.round(last7.reduce((a, b) => a + b, 0) / last7.length) : null;
  const monthlyScore = validScores.length > 0 ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : null;

  return {
    hasData: hasDataForCycle,
    daily: todayScoreObj,
    weekly: weeklyScore !== null ? { score: weeklyScore, rating: getRatingLabel(weeklyScore) } : null,
    monthly: monthlyScore !== null ? { score: monthlyScore, rating: getRatingLabel(monthlyScore) } : null,
    history,
  };
}

function computeStreak(state: StoredState) {
  const today = todayISO();
  const expenseDates = new Set(state.transactions.filter((t) => t.type === 'expense').map((t) => t.txDate));
  if (state.transactions.length === 0) {
    return { currentStreak: 0, longestStreak: 0, noSpendDaysThisCycle: 0, badges: [] };
  }
  const minDate = [...state.transactions].map((t) => t.txDate).sort()[0];
  let currentStreak = 0;
  let cursor = today;
  while (cursor >= minDate) {
    if (!expenseDates.has(cursor)) {
      currentStreak++;
      cursor = addDaysISO(cursor, -1);
    } else break;
  }
  let longestStreak = 0;
  let run = 0;
  let walk = minDate;
  let safety = 0;
  while (walk <= today && safety < 180) {
    if (!expenseDates.has(walk)) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else run = 0;
    walk = addDaysISO(walk, 1);
    safety++;
  }
  const active = [...state.cycles].reverse().find((c) => c.status === 'active');
  let noSpendDaysThisCycle = 0;
  if (active) {
    let d = active.startDate;
    while (d <= today && d <= active.endDate) {
      if (!expenseDates.has(d)) noSpendDaysThisCycle++;
      d = addDaysISO(d, 1);
    }
  }
  const totalTx = state.transactions.length;
  const totalGoalsDone = state.goals.filter((g) => g.currentAmount >= g.targetAmount && g.targetAmount > 0).length;
  return {
    currentStreak,
    longestStreak,
    noSpendDaysThisCycle,
    badges: [
      { id: 'first-entry', title: 'Ledger Initialized', description: 'Recorded your first real transaction.', unlocked: totalTx >= 1 },
      { id: 'no-spend-1', title: 'Zero Outflow Day', description: 'Completed a day with no recorded expenses.', unlocked: longestStreak >= 1 },
      { id: 'no-spend-3', title: 'Three-Day Orbit', description: 'Held a 3-day no-spend streak.', unlocked: longestStreak >= 3 },
      { id: 'no-spend-7', title: 'Full Week Discipline', description: 'Held a 7-day no-spend streak.', unlocked: longestStreak >= 7 },
      { id: 'goal-hit', title: 'Target Reached', description: 'Fully funded at least one savings goal.', unlocked: totalGoalsDone >= 1 },
    ],
  };
}

function pushNotification(state: StoredState, title: string, message: string, kind = 'info') {
  state.notifications.unshift({
    id: genId(state),
    title,
    message,
    kind,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  state.notifications = state.notifications.slice(0, 60);
}

function fail(message: string, status: number): never {
  const err: any = new Error(message);
  err.status = status;
  throw err;
}

async function requireLocalAuth(state: StoredState, token: string) {
  if (!token || !state.user) fail('Authentication required', 401);
  const hash = await sha256Hex(token);
  const session = state.sessions.find((s) => s.tokenHash === hash);
  if (!session) fail('Invalid or expired session', 401);
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    state.sessions = state.sessions.filter((s) => s.tokenHash !== hash);
    saveState(state);
    fail('Session expired', 401);
  }
}

export async function handleLocalApi(path: string, options: RequestInit, token: string): Promise<any> {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const url = new URL(path, 'http://local.spentra');
  const p = url.pathname;
  const state = loadState();

  // ── AUTH ───────────────────────────────────────────────────────────────────
  if (p === '/api/auth/status' && method === 'GET') {
    return {
      configured: Boolean(state.user),
      hintEmail: state.user ? state.user.email : null,
      theme: state.user ? state.user.theme : 'dark',
    };
  }

  if (p === '/api/auth/setup' && method === 'POST') {
    if (state.user) fail('Single account is already configured. Please sign in instead.', 409);
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const monthlyIncome = Number(body.monthlyIncome);
    const currency = String(body.currency || 'INR').trim().toUpperCase().slice(0, 6) || 'INR';
    if (fullName.length < 2) fail('Enter your full name.', 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email address.', 400);
    if (password.length < 6) fail('Password must be at least 6 characters.', 400);
    if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) fail('Enter a valid monthly income greater than 0.', 400);

    const now = new Date().toISOString();
    const pw = await hashSecret(password);
    const recoveryKey = generateRecoveryKey();
    const rec = await hashSecret(recoveryKey);
    state.user = {
      id: 1,
      fullName,
      email,
      passwordHash: pw.hash,
      passwordSalt: pw.salt,
      recoveryHash: rec.hash,
      recoverySalt: rec.salt,
      monthlyIncome,
      currency,
      carryForward: false,
      theme: 'dark',
      notifications: {
        morning: true,
        expense: true,
        warningPct: 80,
        overspend: true,
        night: true,
        largeAmount: 2500,
        duplicate: true,
        unusual: true,
      },
      createdAt: now,
      updatedAt: now,
    };
    ensureActiveCycle(state);
    const fmtDaily = `${currency === 'INR' ? '₹' : currency + ' '}${Math.round(monthlyIncome / 30).toLocaleString('en-IN')}`;
    pushNotification(
      state,
      'Daily Budget Initialized',
      `Good Morning! Your daily income budget is ${fmtDaily}. Every recorded payment updates this balance live.`,
      'morning'
    );
    const rawToken = randomHex(24);
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    state.sessions.push({ tokenHash: await sha256Hex(rawToken), rememberMe: true, expiresAt });
    saveState(state);
    return { token: rawToken, expiresAt, user: getPublicUser(state.user), recoveryKey };
  }

  if (p === '/api/auth/login' && method === 'POST') {
    if (!state.user) fail('No account configured yet. Complete initial setup first.', 404);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);
    if (state.user.email !== email || !(await verifySecret(password, state.user.passwordHash, state.user.passwordSalt))) {
      fail('Invalid email or password.', 401);
    }
    const rawToken = randomHex(24);
    const expiresAt = new Date(Date.now() + (rememberMe ? 30 : 1) * 86400000).toISOString();
    state.sessions.push({ tokenHash: await sha256Hex(rawToken), rememberMe, expiresAt });
    saveState(state);
    return { token: rawToken, expiresAt, user: getPublicUser(state.user) };
  }

  if (p === '/api/auth/recover' && method === 'POST') {
    if (!state.user) fail('No account configured.', 404);
    const email = String(body.email || '').trim().toLowerCase();
    const recoveryKey = String(body.recoveryKey || '').trim().toUpperCase();
    const newPassword = String(body.newPassword || '');
    if (state.user.email !== email || !(await verifySecret(recoveryKey, state.user.recoveryHash, state.user.recoverySalt))) {
      fail('Email or recovery key does not match.', 401);
    }
    if (newPassword.length < 6) fail('New password must be at least 6 characters.', 400);
    const pw = await hashSecret(newPassword);
    const newKey = generateRecoveryKey();
    const rec = await hashSecret(newKey);
    state.user.passwordHash = pw.hash;
    state.user.passwordSalt = pw.salt;
    state.user.recoveryHash = rec.hash;
    state.user.recoverySalt = rec.salt;
    state.user.updatedAt = new Date().toISOString();
    state.sessions = [];
    saveState(state);
    return { ok: true, recoveryKey: newKey };
  }

  if (p === '/api/auth/logout' && method === 'POST') {
    if (token) {
      const h = await sha256Hex(token);
      state.sessions = state.sessions.filter((s) => s.tokenHash !== h);
      saveState(state);
    }
    return { ok: true };
  }

  // Protected endpoints below
  await requireLocalAuth(state, token);

  if (p === '/api/auth/me' && method === 'GET') {
    return { user: getPublicUser(state.user) };
  }

  // ── CATEGORIES ─────────────────────────────────────────────────────────────
  if (p === '/api/categories' && method === 'GET') {
    return { categories: EXPENSE_CATEGORIES, rules: state.categoryRules };
  }

  if (p === '/api/categories/predict' && method === 'POST') {
    return { category: categorize(state, body.merchant, body.type || 'expense', body.paymentMethod || 'UPI') };
  }

  // ── DASHBOARD ──────────────────────────────────────────────────────────────
  if (p === '/api/dashboard' && method === 'GET') {
    const metrics = computeCycleMetrics(state);
    const score = computeScoreSummary(state);
    const cycleTx = state.transactions.filter((t) => t.txDate >= metrics.cycle.startDate && t.txDate <= metrics.cycle.endDate);

    const catMap = new Map<string, number>();
    for (const tx of cycleTx) {
      if (tx.type !== 'expense') continue;
      catMap.set(tx.category, Number(((catMap.get(tx.category) || 0) + Number(tx.amount)).toFixed(2)));
    }
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const dailyTrend = [];
    for (let i = 0; i < metrics.cycle.dayIndex; i++) {
      const d = addDaysISO(metrics.cycle.startDate, i);
      const dayTx = cycleTx.filter((t) => t.txDate === d);
      dailyTrend.push({
        date: d,
        label: d.slice(5),
        spent: computeEffectiveExpense(dayTx),
        income: Number(dayTx.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0).toFixed(2)),
        budget: metrics.cycle.dailyBudget,
      });
    }

    const recentTransactions = [...state.transactions]
      .sort((a, b) => (b.txDate + b.txTime).localeCompare(a.txDate + a.txTime) || b.id - a.id)
      .slice(0, 8);

    saveState(state);
    return {
      metrics,
      score: { hasData: score.hasData, daily: score.daily, weekly: score.weekly, monthly: score.monthly },
      categoryBreakdown,
      dailyTrend,
      recentTransactions,
      unreadNotifications: state.notifications.filter((n) => !n.isRead).length,
      totalTransactions: state.transactions.length,
      streak: computeStreak(state),
    };
  }

  // ── TRANSACTIONS ───────────────────────────────────────────────────────────
  if (p === '/api/transactions' && method === 'GET') {
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const type = url.searchParams.get('type') || 'all';
    const category = url.searchParams.get('category') || 'all';
    const from = url.searchParams.get('from') || '';
    const to = url.searchParams.get('to') || '';

    const rows = state.transactions
      .filter((tx) => {
        if (search && !`${tx.merchant} ${tx.notes} ${tx.reference}`.toLowerCase().includes(search)) return false;
        if (type !== 'all' && tx.type !== type) return false;
        if (category !== 'all' && tx.category !== category) return false;
        if (from && tx.txDate < from) return false;
        if (to && tx.txDate > to) return false;
        return true;
      })
      .sort((a, b) => (b.txDate + b.txTime).localeCompare(a.txDate + a.txTime) || b.id - a.id);

    return { transactions: rows };
  }

  if (p === '/api/transactions' && method === 'POST') {
    const merchant = String(body.merchant || '').trim();
    const amount = Number(body.amount);
    const type = String(body.type || 'expense');
    const paymentMethod = String(body.paymentMethod || 'UPI').trim();
    const accountLabel = String(body.accountLabel || 'Primary Account').trim();
    const reference = String(body.reference || '').trim() || `TXN-${randomHex(3).toUpperCase()}`;
    const notes = String(body.notes || '').trim();
    const txDate = String(body.txDate || todayISO()).trim();
    const txTime = String(body.txTime || nowTimeHHMM()).trim();
    const status = String(body.status || 'completed').trim();
    const requestedCategory = String(body.category || '').trim();

    if (!merchant) fail('Merchant or recipient name is required.', 400);
    if (!Number.isFinite(amount) || amount <= 0) fail('Enter a valid amount greater than 0.', 400);
    if (!['expense', 'income', 'refund', 'reimbursement', 'transfer'].includes(type)) fail('Invalid transaction type.', 400);

    const prevList = [...state.transactions];
    let category: string;
    let autoCategorized = true;
    if (requestedCategory && requestedCategory !== 'auto') {
      category = requestedCategory;
      autoCategorized = false;
      if (type === 'expense') learnRule(state, merchant, category);
    } else {
      category = categorize(state, merchant, type, paymentMethod);
    }

    const tx = {
      id: genId(state),
      merchant,
      amount: Number(amount.toFixed(2)),
      type,
      category,
      paymentMethod,
      accountLabel,
      reference,
      notes,
      txDate,
      txTime,
      status,
      autoCategorized,
      createdAt: new Date().toISOString(),
    };
    state.transactions.push(tx);

    // Evaluate smart alerts
    const alerts: any[] = [];
    const metrics = computeCycleMetrics(state);
    const nPrefs = state.user.notifications;
    const fmt = (n: number) => `${state.user.currency === 'INR' ? '₹' : state.user.currency + ' '}${Math.round(n).toLocaleString('en-IN')}`;

    if (tx.type === 'expense') {
      if (nPrefs.expense) {
        const msg = `${fmt(tx.amount)} spent on ${tx.merchant}. Remaining daily allowance: ${fmt(Math.max(0, metrics.todayRemaining))}.`;
        pushNotification(state, 'Expense Recorded', msg, 'expense');
        alerts.push({ title: 'Expense Recorded', message: msg, kind: 'expense' });
      }
      if (metrics.todayAllowance > 0) {
        const pct = (metrics.todaySpent / metrics.todayAllowance) * 100;
        if (pct >= 100 && nPrefs.overspend) {
          const msg = `You have exceeded your daily budget by ${fmt(metrics.todaySpent - metrics.todayAllowance)}.`;
          pushNotification(state, 'Daily Budget Exceeded', msg, 'overspend');
          alerts.push({ title: 'Daily Budget Exceeded', message: msg, kind: 'overspend' });
        } else if (pct >= nPrefs.warningPct) {
          const msg = `You have used ${Math.round(pct)}% of your daily budget.`;
          pushNotification(state, 'Budget Threshold Warning', msg, 'warning');
          alerts.push({ title: 'Budget Threshold Warning', message: msg, kind: 'warning' });
        }
      }
      if (nPrefs.largeAmount > 0 && tx.amount >= nPrefs.largeAmount) {
        const msg = `Large payment detected: ${fmt(tx.amount)} to ${tx.merchant}.`;
        pushNotification(state, 'Large Payment Alert', msg, 'warning');
        alerts.push({ title: 'Large Payment Alert', message: msg, kind: 'warning' });
      }
      if (nPrefs.duplicate) {
        const dup = prevList.find(
          (t) =>
            t.type === 'expense' &&
            t.txDate === tx.txDate &&
            Math.abs(Number(t.amount) - tx.amount) < 0.01 &&
            t.merchant.toLowerCase() === tx.merchant.toLowerCase()
        );
        if (dup) {
          const msg = `Possible duplicate transaction: ${fmt(tx.amount)} at ${tx.merchant} on ${tx.txDate}.`;
          pushNotification(state, 'Duplicate Alert', msg, 'warning');
          alerts.push({ title: 'Duplicate Alert', message: msg, kind: 'warning' });
        }
      }
      if (nPrefs.unusual) {
        const sameCat = prevList.filter((t) => t.type === 'expense' && t.category === tx.category);
        if (sameCat.length >= 3) {
          const avg = sameCat.reduce((a, t) => a + Number(t.amount), 0) / sameCat.length;
          if (tx.amount > avg * 2.5) {
            const msg = `Unusual spend in ${tx.category}: ${fmt(tx.amount)} is over 2.5x your usual ${fmt(avg)}.`;
            pushNotification(state, 'Unusual Spending Detected', msg, 'warning');
            alerts.push({ title: 'Unusual Spending Detected', message: msg, kind: 'warning' });
          }
        }
      }
    } else if (tx.type === 'income') {
      const msg = `${fmt(tx.amount)} credited from ${tx.merchant}. Logged as incoming funds.`;
      pushNotification(state, 'Income Credited', msg, 'income');
      alerts.push({ title: 'Income Credited', message: msg, kind: 'income' });
    } else if (tx.type === 'transfer') {
      const msg = `${fmt(tx.amount)} self-transfer recorded and excluded from expenditure.`;
      pushNotification(state, 'Self Transfer Excluded', msg, 'info');
      alerts.push({ title: 'Self Transfer Excluded', message: msg, kind: 'info' });
    }

    saveState(state);
    return { transaction: tx, alerts };
  }

  const txMatch = p.match(/^\/api\/transactions\/(\d+)$/);
  if (txMatch && method === 'PATCH') {
    const id = Number(txMatch[1]);
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) fail('Transaction not found.', 404);
    if (body.merchant !== undefined) tx.merchant = String(body.merchant).trim();
    if (body.amount !== undefined) tx.amount = Number(Number(body.amount).toFixed(2));
    if (body.type !== undefined) tx.type = String(body.type);
    if (body.paymentMethod !== undefined) tx.paymentMethod = String(body.paymentMethod).trim();
    if (body.accountLabel !== undefined) tx.accountLabel = String(body.accountLabel).trim();
    if (body.notes !== undefined) tx.notes = String(body.notes).trim();
    if (body.txDate !== undefined) tx.txDate = String(body.txDate).trim();
    if (body.txTime !== undefined) tx.txTime = String(body.txTime).trim();
    if (body.status !== undefined) tx.status = String(body.status).trim();
    if (body.category !== undefined) {
      tx.category = String(body.category).trim();
      tx.autoCategorized = false;
      if (tx.type === 'expense' && body.learnRule !== false) learnRule(state, tx.merchant, tx.category);
    }
    saveState(state);
    return { transaction: tx, learnedRule: Boolean(body.category !== undefined && tx.type === 'expense') };
  }

  if (txMatch && method === 'DELETE') {
    const id = Number(txMatch[1]);
    state.transactions = state.transactions.filter((t) => t.id !== id);
    saveState(state);
    return { ok: true };
  }

  // ── ANALYTICS ──────────────────────────────────────────────────────────────
  if (p === '/api/analytics' && method === 'GET') {
    const metrics = computeCycleMetrics(state);
    const cycleTx = state.transactions.filter((t) => t.txDate >= metrics.cycle.startDate && t.txDate <= metrics.cycle.endDate);
    const catMap = new Map<string, number>();
    for (const tx of cycleTx) {
      if (tx.type !== 'expense') continue;
      catMap.set(tx.category, Number(((catMap.get(tx.category) || 0) + Number(tx.amount)).toFixed(2)));
    }
    const categories = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: metrics.totalSpent > 0 ? Number(((amount / metrics.totalSpent) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const daily = [];
    for (let i = 0; i < metrics.cycle.dayIndex; i++) {
      const d = addDaysISO(metrics.cycle.startDate, i);
      const rows = cycleTx.filter((t) => t.txDate === d);
      daily.push({
        date: d,
        label: d.slice(5),
        spent: computeEffectiveExpense(rows),
        income: Number(rows.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0).toFixed(2)),
        budget: metrics.cycle.dailyBudget,
      });
    }

    const weekly = [];
    for (let w = 0; w < 5; w++) {
      const wStart = addDaysISO(metrics.cycle.startDate, w * 7);
      const wEnd = addDaysISO(metrics.cycle.startDate, Math.min(29, w * 7 + 6));
      if (wStart > metrics.cycle.endDate) break;
      const rows = cycleTx.filter((t) => t.txDate >= wStart && t.txDate <= wEnd);
      weekly.push({
        label: `W${w + 1}`,
        range: `${wStart.slice(5)} to ${wEnd.slice(5)}`,
        spent: computeEffectiveExpense(rows),
        income: Number(rows.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0).toFixed(2)),
      });
    }

    const monthMap = new Map<string, any[]>();
    for (const tx of state.transactions) {
      const m = tx.txDate.slice(0, 7);
      if (!monthMap.has(m)) monthMap.set(m, []);
      monthMap.get(m)!.push(tx);
    }
    const monthly = Array.from(monthMap.entries()).map(([month, rows]) => ({
      label: month,
      spent: computeEffectiveExpense(rows),
      income: Number(rows.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0).toFixed(2)),
    }));

    const today = todayISO();
    const heatMap = new Map<string, number>();
    for (const tx of state.transactions) {
      if (tx.type === 'expense') heatMap.set(tx.txDate, (heatMap.get(tx.txDate) || 0) + Number(tx.amount));
    }
    const heatmap = [];
    for (let i = 83; i >= 0; i--) {
      const d = addDaysISO(today, -i);
      heatmap.push({ date: d, amount: Number((heatMap.get(d) || 0).toFixed(2)) });
    }

    const hasExpenses = metrics.totalSpent > 0;
    const elapsedDays = Math.max(1, metrics.cycle.dayIndex);
    const upcomingCommitments = state.calendarEvents
      .filter((e) => !e.paid && e.dueDate >= today && e.dueDate <= metrics.cycle.endDate)
      .reduce((a, e) => a + Number(e.amount), 0);
    const avgDailySpend = hasExpenses ? metrics.totalSpent / elapsedDays : 0;
    const projectedMonthlyExpense = hasExpenses ? Number((avgDailySpend * 30 + upcomingCommitments).toFixed(2)) : 0;
    const projectedSavings = hasExpenses ? Number((metrics.cycle.monthlyIncome - projectedMonthlyExpense).toFixed(2)) : 0;
    const potentialOverrun =
      hasExpenses && projectedMonthlyExpense > metrics.cycle.monthlyIncome
        ? Number((projectedMonthlyExpense - metrics.cycle.monthlyIncome).toFixed(2))
        : 0;

    return {
      hasData: state.transactions.length > 0,
      metrics,
      categories,
      daily,
      weekly,
      monthly,
      heatmap,
      predictions: hasExpenses
        ? {
            isEstimate: true,
            avgDailySpend: Number(avgDailySpend.toFixed(2)),
            upcomingCommitments: Number(upcomingCommitments.toFixed(2)),
            projectedMonthlyExpense,
            projectedSavings,
            potentialOverrun,
          }
        : null,
    };
  }

  // ── BUDGET ─────────────────────────────────────────────────────────────────
  if (p === '/api/budget' && method === 'GET') {
    const metrics = computeCycleMetrics(state);
    const score = computeScoreSummary(state);
    const history = [...state.cycles].reverse().map((c) => {
      const tx = state.transactions.filter((t) => t.txDate >= c.startDate && t.txDate <= c.endDate);
      const totalSpent = computeEffectiveExpense(tx);
      return { ...c, totalSpent, remaining: Number((c.monthlyIncome - totalSpent).toFixed(2)), txCount: tx.length };
    });
    const todayTransactions = state.transactions.filter((t) => t.txDate === metrics.today);
    saveState(state);
    return { metrics, todayScore: score.daily, todayTransactions, history };
  }

  if (p === '/api/budget/config' && method === 'PATCH') {
    const cycle = ensureActiveCycle(state);
    if (body.monthlyIncome !== undefined) {
      const inc = Number(body.monthlyIncome);
      if (!Number.isFinite(inc) || inc <= 0) fail('Monthly income must be > 0.', 400);
      state.user.monthlyIncome = inc;
      cycle.monthlyIncome = inc;
      cycle.dailyBudget = Number((inc / 30).toFixed(2));
    }
    if (body.carryForward !== undefined) {
      state.user.carryForward = Boolean(body.carryForward);
      cycle.carryForwardEnabled = Boolean(body.carryForward);
    }
    state.user.updatedAt = new Date().toISOString();
    saveState(state);
    return { user: getPublicUser(state.user), metrics: computeCycleMetrics(state) };
  }

  if (p === '/api/budget/new-cycle' && method === 'POST') {
    const active = ensureActiveCycle(state);
    active.status = 'completed';
    const start = todayISO();
    const end = addDaysISO(start, 29);
    state.cycles.push({
      id: genId(state),
      startDate: start,
      endDate: end,
      monthlyIncome: state.user.monthlyIncome,
      dailyBudget: Number((state.user.monthlyIncome / 30).toFixed(2)),
      carryForwardEnabled: Boolean(state.user.carryForward),
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    pushNotification(state, 'New 30-Day Cycle Started', `Fresh cycle started (${start} to ${end}). Historical transactions remain preserved.`, 'info');
    saveState(state);
    return { metrics: computeCycleMetrics(state) };
  }

  // ── SCORE ──────────────────────────────────────────────────────────────────
  if (p === '/api/score' && method === 'GET') {
    return computeScoreSummary(state);
  }

  // ── GOALS ──────────────────────────────────────────────────────────────────
  if (p === '/api/goals' && method === 'GET') {
    return { goals: [...state.goals].reverse(), streak: computeStreak(state) };
  }

  if (p === '/api/goals' && method === 'POST') {
    const name = String(body.name || '').trim();
    const targetAmount = Number(body.targetAmount);
    if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) fail('Goal name and valid target amount required.', 400);
    const goal = {
      id: genId(state),
      name,
      category: String(body.category || 'Emergency Fund').trim(),
      targetAmount: Number(targetAmount.toFixed(2)),
      currentAmount: 0,
      targetDate: String(body.targetDate || '').trim(),
      createdAt: new Date().toISOString(),
      contributions: [],
    };
    state.goals.push(goal);
    saveState(state);
    return { goal };
  }

  const contribMatch = p.match(/^\/api\/goals\/(\d+)\/contribute$/);
  if (contribMatch && method === 'POST') {
    const id = Number(contribMatch[1]);
    const goal = state.goals.find((g) => g.id === id);
    if (!goal) fail('Goal not found.', 404);
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) fail('Contribution must be > 0.', 400);
    goal.currentAmount = Number((goal.currentAmount + amount).toFixed(2));
    goal.contributions = goal.contributions || [];
    goal.contributions.unshift({ id: genId(state), amount, note: String(body.note || '').trim(), createdAt: new Date().toISOString() });
    saveState(state);
    return { goal };
  }

  const goalMatch = p.match(/^\/api\/goals\/(\d+)$/);
  if (goalMatch && method === 'DELETE') {
    state.goals = state.goals.filter((g) => g.id !== Number(goalMatch[1]));
    saveState(state);
    return { ok: true };
  }

  // ── CALENDAR ───────────────────────────────────────────────────────────────
  if (p === '/api/calendar' && method === 'GET') {
    const month = url.searchParams.get('month') || todayISO().slice(0, 7);
    const dailySpend: Record<string, number> = {};
    for (const t of state.transactions) {
      if (t.type === 'expense' && t.txDate.startsWith(month)) {
        dailySpend[t.txDate] = Number(((dailySpend[t.txDate] || 0) + Number(t.amount)).toFixed(2));
      }
    }
    const events = [...state.calendarEvents].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return { month, events, dailySpend };
  }

  if (p === '/api/calendar' && method === 'POST') {
    const title = String(body.title || '').trim();
    const amount = Number(body.amount);
    if (!title || !Number.isFinite(amount) || amount <= 0) fail('Title and valid amount are required.', 400);
    const ev = {
      id: genId(state),
      title,
      eventType: String(body.eventType || 'bill'),
      amount: Number(amount.toFixed(2)),
      dueDate: String(body.dueDate || todayISO()).trim(),
      recurring: String(body.recurring || 'none'),
      category: String(body.category || 'Bills & Utilities').trim(),
      paid: false,
      notes: String(body.notes || '').trim(),
    };
    state.calendarEvents.push(ev);
    saveState(state);
    return { event: ev };
  }

  const calMatch = p.match(/^\/api\/calendar\/(\d+)$/);
  if (calMatch && method === 'PATCH') {
    const ev = state.calendarEvents.find((e) => e.id === Number(calMatch[1]));
    if (!ev) fail('Event not found.', 404);
    if (body.paid !== undefined) ev.paid = Boolean(body.paid);
    saveState(state);
    return { ok: true, paid: ev.paid };
  }

  if (calMatch && method === 'DELETE') {
    state.calendarEvents = state.calendarEvents.filter((e) => e.id !== Number(calMatch[1]));
    saveState(state);
    return { ok: true };
  }

  // ── NOTIFICATIONS ──────────────────────────────────────────────────────────
  if (p === '/api/notifications' && method === 'GET') {
    return { notifications: state.notifications };
  }
  if (p === '/api/notifications/read-all' && method === 'POST') {
    state.notifications.forEach((n) => (n.isRead = true));
    saveState(state);
    return { ok: true };
  }
  if (p === '/api/notifications' && method === 'DELETE') {
    state.notifications = [];
    saveState(state);
    return { ok: true };
  }

  // ── SETTINGS ───────────────────────────────────────────────────────────────
  if (p === '/api/settings' && method === 'PATCH') {
    const u = state.user;
    if (body.fullName !== undefined) u.fullName = String(body.fullName).trim();
    if (body.monthlyIncome !== undefined) {
      const inc = Number(body.monthlyIncome);
      if (!Number.isFinite(inc) || inc <= 0) fail('Valid monthly income required.', 400);
      u.monthlyIncome = inc;
    }
    if (body.currency !== undefined) u.currency = String(body.currency).trim().toUpperCase().slice(0, 6);
    if (body.carryForward !== undefined) u.carryForward = Boolean(body.carryForward);
    if (body.theme !== undefined) u.theme = body.theme === 'light' ? 'light' : 'dark';
    if (body.notifications) {
      u.notifications = {
        ...u.notifications,
        ...body.notifications,
        warningPct: Math.min(99, Math.max(20, Number(body.notifications.warningPct ?? u.notifications.warningPct))),
        largeAmount: Math.max(0, Number(body.notifications.largeAmount ?? u.notifications.largeAmount)),
      };
    }
    u.updatedAt = new Date().toISOString();
    const cycle = ensureActiveCycle(state);
    cycle.monthlyIncome = u.monthlyIncome;
    cycle.dailyBudget = Number((u.monthlyIncome / 30).toFixed(2));
    cycle.carryForwardEnabled = Boolean(u.carryForward);
    saveState(state);
    return { user: getPublicUser(u) };
  }

  if (p === '/api/settings/password' && method === 'POST') {
    const cur = String(body.currentPassword || '');
    const next = String(body.newPassword || '');
    if (!(await verifySecret(cur, state.user.passwordHash, state.user.passwordSalt))) fail('Current password is incorrect.', 401);
    if (next.length < 6) fail('New password must be at least 6 characters.', 400);
    const pw = await hashSecret(next);
    state.user.passwordHash = pw.hash;
    state.user.passwordSalt = pw.salt;
    state.user.updatedAt = new Date().toISOString();
    saveState(state);
    return { ok: true };
  }

  if (p === '/api/settings/recovery-key' && method === 'POST') {
    const newKey = generateRecoveryKey();
    const rec = await hashSecret(newKey);
    state.user.recoveryHash = rec.hash;
    state.user.recoverySalt = rec.salt;
    state.user.updatedAt = new Date().toISOString();
    saveState(state);
    return { recoveryKey: newKey };
  }

  if (p === '/api/settings/reset-data' && method === 'POST') {
    state.transactions = [];
    state.goals = [];
    state.calendarEvents = [];
    state.notifications = [];
    state.categoryRules = [];
    state.cycles = [];
    ensureActiveCycle(state);
    saveState(state);
    return { ok: true };
  }

  if (p === '/api/settings/account' && method === 'DELETE') {
    saveState(emptyState());
    return { ok: true };
  }

  fail(`Unknown endpoint: ${method} ${p}`, 404);
}
