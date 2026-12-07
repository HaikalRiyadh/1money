import type {
  LedgerTransactionType,
  SavingsGoalItem,
  TransactionItem,
} from "./validation";

export function parseSavedGlassJson<T extends Record<string, unknown>>(
  rawJson: string,
  fallback: T
): Partial<T> {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Partial<T>;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export type AdaptedTransaction = {
  id: string;
  name: string;
  category: string;
  date: string;
  amount: number;
  status: string;
  kind: LedgerTransactionType;
};

export type AdaptedCashFlowPoint = {
  label: string;
  income: number;
  expenses: number;
};

export type AdaptedCategoryBreakdown = {
  category: string;
  amount: number;
};

export type AdaptedCashFlowPeriod = {
  id: "week" | "month" | "year";
  label: string;
  points: AdaptedCashFlowPoint[];
  categories: AdaptedCategoryBreakdown[];
  description?: string;
};

export type AdaptedBalanceChange = {
  percent: number;
  label: string;
};

export type AdaptedWorkspaceData = {
  totalCash: number;
  totalAllocated: number;
  balance: number;
  balanceChange?: AdaptedBalanceChange;
  transactions: AdaptedTransaction[];
  cashFlowPeriods: AdaptedCashFlowPeriod[];
};

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateWithYear(target: Date, now: Date): string {
  const targetKey = dayKey(target);
  if (targetKey === dayKey(now)) return "Hari Ini";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (targetKey === dayKey(yesterday)) return "Kemarin";

  return `${target.getDate()} ${SHORT_MONTHS_ID[target.getMonth()]} ${target.getFullYear()}`;
}

function mapTransactionStatus(type: LedgerTransactionType): string {
  switch (type) {
    case "GOAL_ALLOCATE":
      return "Terkunci";
    case "GOAL_RELEASE":
      return "Ditarik";
    case "GOAL_SPEND":
      return "Pakai Tabungan";
    default:
      return "Completed";
  }
}

function mapTransactionSignedAmount(
  type: LedgerTransactionType,
  amount: number
): number {
  if (type === "INCOME" || type === "GOAL_RELEASE") return amount;
  return -amount;
}

function mapTransactionCaption(item: TransactionItem): string {
  if (item.description?.trim()) return item.description.trim();
  if (item.type === "GOAL_ALLOCATE") {
    return item.goalName
      ? `Sisihkan ke ${item.goalName}`
      : "Alokasi ke tabungan";
  }
  if (item.type === "GOAL_RELEASE") {
    return item.goalName ? `Tarik dari ${item.goalName}` : "Tarik dari tabungan";
  }
  if (item.type === "GOAL_SPEND") {
    return item.goalName ? `Pakai ${item.goalName}` : item.category;
  }
  return item.category;
}

function isInPeriod(
  target: Date,
  periodId: "week" | "month" | "year",
  now: Date
): boolean {
  if (periodId === "week") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const end = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999
    );
    return target >= start && target <= end;
  }
  if (periodId === "month") {
    return (
      target.getFullYear() === now.getFullYear() &&
      target.getMonth() === now.getMonth()
    );
  }
  return target.getFullYear() === now.getFullYear();
}

export function computeCategoryBreakdown(
  items: TransactionItem[],
  periodId: "week" | "month" | "year",
  now: Date = new Date()
): AdaptedCategoryBreakdown[] {
  const totals = new Map<string, number>();

  for (const item of items) {
    if (item.type !== "EXPENSE" && item.type !== "GOAL_SPEND") continue;
    const d = new Date(item.date);
    if (!isInPeriod(d, periodId, now)) continue;
    totals.set(item.category, (totals.get(item.category) ?? 0) + item.amount);
  }

  return Array.from(totals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function buildWorkspaceData(
  items: TransactionItem[],
  goals: SavingsGoalItem[] = [],
  now: Date = new Date()
): AdaptedWorkspaceData {
  let totalCash = 0;

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const prevMonthDate = new Date(currentYear, currentMonth - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();

  let currentMonthCashFlow = 0;
  let prevMonthCashFlow = 0;

  const dailyTotals = new Map<string, { income: number; expenses: number }>();
  const yearlyTotals = Array.from({ length: 12 }, (_, idx) => ({
    label: SHORT_MONTHS_ID[idx],
    income: 0,
    expenses: 0,
  }));

  const transactions: AdaptedTransaction[] = items.map((item) => {
    const d = new Date(item.date);
    const isRealIncome = item.type === "INCOME";
    const isRealExpense =
      item.type === "EXPENSE" || item.type === "GOAL_SPEND";

    if (isRealIncome) totalCash += item.amount;
    else if (isRealExpense) totalCash -= item.amount;

    const cashDelta = isRealIncome ? item.amount : isRealExpense ? -item.amount : 0;

    if (cashDelta !== 0) {
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        currentMonthCashFlow += cashDelta;
      } else if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) {
        prevMonthCashFlow += cashDelta;
      }

      const key = dayKey(d);
      const dayBucket = dailyTotals.get(key) ?? { income: 0, expenses: 0 };
      if (isRealIncome) dayBucket.income += item.amount;
      else dayBucket.expenses += item.amount;
      dailyTotals.set(key, dayBucket);

      if (d.getFullYear() === currentYear) {
        if (isRealIncome) yearlyTotals[d.getMonth()].income += item.amount;
        else yearlyTotals[d.getMonth()].expenses += item.amount;
      }
    }

    return {
      id: String(item.id),
      name: mapTransactionCaption(item),
      category: item.category,
      date: formatDateWithYear(d, now),
      amount: mapTransactionSignedAmount(item.type, item.amount),
      status: mapTransactionStatus(item.type),
      kind: item.type,
    };
  });

  const totalAllocated = goals.reduce(
    (sum, g) => sum + (Number.isFinite(g.saved) ? Math.max(0, g.saved) : 0),
    0
  );

  const weekPoints: AdaptedCashFlowPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const bucket = dailyTotals.get(dayKey(d)) ?? { income: 0, expenses: 0 };
    weekPoints.push({
      label: `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`,
      income: bucket.income,
      expenses: bucket.expenses,
    });
  }

  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const monthPoints: AdaptedCashFlowPoint[] = [];
  for (let day = 1; day <= daysInCurrentMonth; day++) {
    const d = new Date(currentYear, currentMonth, day);
    const bucket = dailyTotals.get(dayKey(d)) ?? { income: 0, expenses: 0 };
    monthPoints.push({
      label: `${day} ${SHORT_MONTHS_ID[currentMonth]}`,
      income: bucket.income,
      expenses: bucket.expenses,
    });
  }

  let balanceChange: AdaptedBalanceChange | undefined;
  if (prevMonthCashFlow !== 0) {
    const percent =
      Math.round(
        ((currentMonthCashFlow - prevMonthCashFlow) /
          Math.abs(prevMonthCashFlow)) *
          1000
      ) / 10;
    balanceChange = {
      percent,
      label: "dibanding bulan lalu",
    };
  }

  return {
    totalCash,
    totalAllocated,
    balance: totalCash - totalAllocated,
    balanceChange,
    transactions,
    cashFlowPeriods: [
      {
        id: "week",
        label: "Minggu",
        description: "Total arus kas nyata 7 hari terakhir.",
        points: weekPoints,
        categories: computeCategoryBreakdown(items, "week", now),
      },
      {
        id: "month",
        label: "Bulan",
        description: `Ringkasan arus kas nyata bulan ${SHORT_MONTHS_ID[currentMonth]} ${currentYear}.`,
        points: monthPoints,
        categories: computeCategoryBreakdown(items, "month", now),
      },
      {
        id: "year",
        label: "Tahun",
        description: `Akumulasi arus kas nyata tahun ${currentYear}.`,
        points: yearlyTotals,
        categories: computeCategoryBreakdown(items, "year", now),
      },
    ],
  };
}
