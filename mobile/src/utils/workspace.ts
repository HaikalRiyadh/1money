export type LedgerTransactionType =
  | 'INCOME'
  | 'EXPENSE'
  | 'GOAL_ALLOCATE'
  | 'GOAL_RELEASE'
  | 'GOAL_SPEND';

export type GoalMutationKind = 'ALLOCATE' | 'RELEASE' | 'SPEND';

export interface MobileTransaction {
  id: number;
  type: LedgerTransactionType;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  goalId?: number | null;
  goalName?: string | null;
  syncStatus?: 'SYNCED' | 'PENDING_CREATE';
}

export interface MobileSavingsGoal {
  id: number;
  name: string;
  saved: number;
  target: number;
  color?: string | null;
}

export interface MobileCashFlowPoint {
  label: string;
  income: number;
  expenses: number;
}

export interface MobileCategoryBreakdown {
  category: string;
  amount: number;
}

export interface MobileCashFlowPeriod {
  id: 'week' | 'month' | 'year';
  label: string;
  points: MobileCashFlowPoint[];
  categories: MobileCategoryBreakdown[];
  description: string;
}

export interface MobileAdaptedTransaction {
  id: number;
  type: LedgerTransactionType;
  caption: string;
  category: string;
  date: string;
  dateLabel: string;
  amount: number;
  signedAmount: number;
  status: string;
}

export interface MobileWorkspaceData {
  totalCash: number;
  totalAllocated: number;
  balance: number;
  balanceChange?: { percent: number; label: string };
  transactions: MobileAdaptedTransaction[];
  cashFlowPeriods: MobileCashFlowPeriod[];
}

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateLabel(iso: string, now: Date): string {
  const todayKey = toDayKey(now);
  if (iso === todayKey) return 'Hari Ini';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (iso === toDayKey(yesterday)) return 'Kemarin';

  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    const [y, m, d] = parts;
    return `${d} ${SHORT_MONTHS_ID[m - 1] ?? ''} ${y}`;
  }
  return iso;
}

function parseIsoDate(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(iso);
}

function mapStatus(type: LedgerTransactionType): string {
  switch (type) {
    case 'GOAL_ALLOCATE':
      return 'Terkunci';
    case 'GOAL_RELEASE':
      return 'Ditarik';
    case 'GOAL_SPEND':
      return 'Pakai Tabungan';
    default:
      return 'Completed';
  }
}

function mapCaption(tx: MobileTransaction): string {
  if (tx.description?.trim()) return tx.description.trim();
  if (tx.type === 'GOAL_ALLOCATE') {
    return tx.goalName ? `Sisihkan ke ${tx.goalName}` : 'Alokasi ke tabungan';
  }
  if (tx.type === 'GOAL_RELEASE') {
    return tx.goalName ? `Tarik dari ${tx.goalName}` : 'Tarik dari tabungan';
  }
  if (tx.type === 'GOAL_SPEND') {
    return tx.goalName ? `Pakai ${tx.goalName}` : tx.category;
  }
  return tx.category;
}

function isInPeriod(
  target: Date,
  periodId: 'week' | 'month' | 'year',
  now: Date
): boolean {
  if (periodId === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return target >= start && target <= end;
  }
  if (periodId === 'month') {
    return target.getFullYear() === now.getFullYear() && target.getMonth() === now.getMonth();
  }
  return target.getFullYear() === now.getFullYear();
}

export function computeMobileCategoryBreakdown(
  items: MobileTransaction[],
  periodId: 'week' | 'month' | 'year',
  now: Date = new Date()
): MobileCategoryBreakdown[] {
  const totals = new Map<string, number>();

  for (const item of items) {
    if (item.type !== 'EXPENSE' && item.type !== 'GOAL_SPEND') continue;
    const d = parseIsoDate(item.date);
    if (!isInPeriod(d, periodId, now)) continue;
    totals.set(item.category, (totals.get(item.category) ?? 0) + item.amount);
  }

  return Array.from(totals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function buildMobileWorkspaceData(
  items: MobileTransaction[],
  goals: MobileSavingsGoal[] = [],
  now: Date = new Date()
): MobileWorkspaceData {
  let totalCash = 0;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const prevDate = new Date(currentYear, currentMonth - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = prevDate.getMonth();

  let currentMonthCashFlow = 0;
  let prevMonthCashFlow = 0;

  const dailyTotals = new Map<string, { income: number; expenses: number }>();
  const yearlyTotals = Array.from({ length: 12 }, (_, idx) => ({
    label: SHORT_MONTHS_ID[idx],
    income: 0,
    expenses: 0,
  }));

  const adaptedTransactions: MobileAdaptedTransaction[] = items.map((tx) => {
    const d = parseIsoDate(tx.date);
    const isRealIncome = tx.type === 'INCOME';
    const isRealExpense = tx.type === 'EXPENSE' || tx.type === 'GOAL_SPEND';

    if (isRealIncome) totalCash += tx.amount;
    else if (isRealExpense) totalCash -= tx.amount;

    const cashDelta = isRealIncome ? tx.amount : isRealExpense ? -tx.amount : 0;
    if (cashDelta !== 0) {
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        currentMonthCashFlow += cashDelta;
      } else if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) {
        prevMonthCashFlow += cashDelta;
      }

      const dayBucket = dailyTotals.get(tx.date) ?? { income: 0, expenses: 0 };
      if (isRealIncome) dayBucket.income += tx.amount;
      else dayBucket.expenses += tx.amount;
      dailyTotals.set(tx.date, dayBucket);

      if (d.getFullYear() === currentYear) {
        if (isRealIncome) yearlyTotals[d.getMonth()].income += tx.amount;
        else yearlyTotals[d.getMonth()].expenses += tx.amount;
      }
    }

    const signedAmount =
      tx.type === 'INCOME' || tx.type === 'GOAL_RELEASE' ? tx.amount : -tx.amount;

    return {
      id: tx.id,
      type: tx.type,
      caption: mapCaption(tx),
      category: tx.category,
      date: tx.date,
      dateLabel: formatDateLabel(tx.date, now),
      amount: tx.amount,
      signedAmount,
      status: mapStatus(tx.type),
    };
  });

  const totalAllocated = goals.reduce(
    (sum, g) => sum + (Number.isFinite(g.saved) ? Math.max(0, g.saved) : 0),
    0
  );

  const weekPoints: MobileCashFlowPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = toDayKey(d);
    const bucket = dailyTotals.get(key) ?? { income: 0, expenses: 0 };
    weekPoints.push({
      label: `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`,
      income: bucket.income,
      expenses: bucket.expenses,
    });
  }

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const monthPoints: MobileCashFlowPoint[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(currentYear, currentMonth, day);
    const bucket = dailyTotals.get(toDayKey(d)) ?? { income: 0, expenses: 0 };
    monthPoints.push({
      label: `${day} ${SHORT_MONTHS_ID[currentMonth]}`,
      income: bucket.income,
      expenses: bucket.expenses,
    });
  }

  let balanceChange: { percent: number; label: string } | undefined;
  if (prevMonthCashFlow !== 0) {
    const percent =
      Math.round(
        ((currentMonthCashFlow - prevMonthCashFlow) / Math.abs(prevMonthCashFlow)) *
          1000
      ) / 10;
    balanceChange = { percent, label: 'dibanding bulan lalu' };
  }

  return {
    totalCash,
    totalAllocated,
    balance: totalCash - totalAllocated,
    balanceChange,
    transactions: adaptedTransactions,
    cashFlowPeriods: [
      {
        id: 'week',
        label: 'Minggu',
        points: weekPoints,
        categories: computeMobileCategoryBreakdown(items, 'week', now),
        description: 'Total arus kas nyata 7 hari terakhir.',
      },
      {
        id: 'month',
        label: 'Bulan',
        points: monthPoints,
        categories: computeMobileCategoryBreakdown(items, 'month', now),
        description: `Ringkasan arus kas nyata bulan ${SHORT_MONTHS_ID[currentMonth]} ${currentYear}.`,
      },
      {
        id: 'year',
        label: 'Tahun',
        points: yearlyTotals,
        categories: computeMobileCategoryBreakdown(items, 'year', now),
        description: `Akumulasi arus kas nyata tahun ${currentYear}.`,
      },
    ],
  };
}
