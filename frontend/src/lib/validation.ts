export type TransactionType = "INCOME" | "EXPENSE";

export type LedgerTransactionType =
  | TransactionType
  | "GOAL_ALLOCATE"
  | "GOAL_RELEASE"
  | "GOAL_SPEND";

export type GoalMutationKind = "ALLOCATE" | "RELEASE" | "SPEND";

export type AddTransactionInput = {
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  date: Date;
};

export type TransactionItem = {
  id: number;
  type: LedgerTransactionType;
  amount: number;
  category: string;
  description: string | null;
  date: Date;
  createdAt: Date;
  goalId?: number | null;
  goalName?: string | null;
};

export type SavingsGoalItem = {
  id: number;
  name: string;
  saved: number;
  target: number;
  color: string | null;
};

export type RawTransactionInput = {
  type: unknown;
  amount: unknown;
  category: unknown;
  description?: unknown;
  date: unknown;
};

export type ValidatedTransactionInput = {
  type: TransactionType;
  amount: number;
  category: string;
  description: string | null;
  date: Date;
};

export type ValidatedGoalInput = {
  name: string;
  target: number;
  initialSaved: number;
  color: string;
};

export type ValidatedGoalMutationInput = {
  goalId: number;
  kind: GoalMutationKind;
  amount: number;
  category: string;
  description: string | null;
  date: Date;
};

export type LedgerTotals = {
  totalCash: number;
  totalAllocated: number;
  availableBalance: number;
};

export function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function validateTransactionInput(
  input: RawTransactionInput
): ValidatedTransactionInput {
  if (input.type !== "INCOME" && input.type !== "EXPENSE") {
    throw new Error("Tipe transaksi harus INCOME atau EXPENSE");
  }

  if (
    typeof input.amount !== "number" ||
    !Number.isFinite(input.amount) ||
    input.amount <= 0
  ) {
    throw new Error("Nominal transaksi harus berupa angka positif");
  }

  if (typeof input.category !== "string" || !input.category.trim()) {
    throw new Error("Kategori transaksi wajib diisi");
  }

  const parsedDate =
    input.date instanceof Date ? input.date : new Date(String(input.date));
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Tanggal transaksi tidak valid");
  }

  const cleanedDescription =
    typeof input.description === "string" && input.description.trim()
      ? input.description.trim()
      : null;

  return {
    type: input.type,
    amount: input.amount,
    category: input.category.trim(),
    description: cleanedDescription,
    date: parsedDate,
  };
}

export function validateTransactionId(id: unknown): number {
  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
    throw new Error("ID transaksi tidak valid");
  }
  return id;
}

export function validateGoalInput(input: {
  name: unknown;
  target: unknown;
  initialSaved?: unknown;
  color?: unknown;
}): ValidatedGoalInput {
  if (typeof input.name !== "string" || !input.name.trim()) {
    throw new Error("Nama target tabungan wajib diisi");
  }

  if (
    typeof input.target !== "number" ||
    !Number.isFinite(input.target) ||
    input.target <= 0
  ) {
    throw new Error("Target nominal harus lebih besar dari 0");
  }

  const rawInitial = input.initialSaved ?? 0;
  if (
    typeof rawInitial !== "number" ||
    !Number.isFinite(rawInitial) ||
    rawInitial < 0
  ) {
    throw new Error("Dana awal tabungan tidak boleh negatif");
  }

  const rawColor = typeof input.color === "string" ? input.color.trim() : "";
  const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : "#326b54";

  return {
    name: input.name.trim(),
    target: input.target,
    initialSaved: rawInitial,
    color,
  };
}

export function validateGoalMutationInput(input: {
  goalId: unknown;
  kind: unknown;
  amount: unknown;
  category?: unknown;
  description?: unknown;
  date: unknown;
}): ValidatedGoalMutationInput {
  const goalId = validateTransactionId(input.goalId);

  if (
    input.kind !== "ALLOCATE" &&
    input.kind !== "RELEASE" &&
    input.kind !== "SPEND"
  ) {
    throw new Error("Jenis mutasi tabungan tidak valid");
  }

  if (
    typeof input.amount !== "number" ||
    !Number.isFinite(input.amount) ||
    input.amount <= 0
  ) {
    throw new Error("Nominal mutasi harus berupa angka positif");
  }

  const parsedDate =
    input.date instanceof Date ? input.date : new Date(String(input.date));
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Tanggal mutasi tidak valid");
  }

  const rawCategory =
    typeof input.category === "string" ? input.category.trim() : "";
  const category =
    input.kind === "SPEND" ? rawCategory || "Lainnya" : "Tabungan";

  const description =
    typeof input.description === "string" && input.description.trim()
      ? input.description.trim()
      : null;

  return {
    goalId,
    kind: input.kind,
    amount: input.amount,
    category,
    description,
    date: parsedDate,
  };
}

export function computeLedgerTotals(
  transactions: Array<{ type: string; amount: number }>,
  goals: Array<{ saved: number }>
): LedgerTotals {
  let totalCash = 0;
  for (const tx of transactions) {
    if (tx.type === "INCOME") totalCash += tx.amount;
    else if (tx.type === "EXPENSE" || tx.type === "GOAL_SPEND") {
      totalCash -= tx.amount;
    }
  }

  const totalAllocated = goals.reduce(
    (sum, g) => sum + (Number.isFinite(g.saved) ? Math.max(0, g.saved) : 0),
    0
  );

  return {
    totalCash,
    totalAllocated,
    availableBalance: totalCash - totalAllocated,
  };
}
