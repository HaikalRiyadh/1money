"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// ─── Types ───────────────────────────────────────────────
export type TransactionType = "INCOME" | "EXPENSE";

export type AddTransactionInput = {
  type: TransactionType;
  amount: number;
  category: string;
  description?: string;
  date: Date;
};

export type DailySummary = {
  totalIncome: number;
  totalExpense: number;
  balance: number;
};

export type TransactionItem = {
  id: number;
  type: TransactionType;
  amount: number;
  category: string;
  description: string | null;
  date: Date;
  createdAt: Date;
};

// ─── Helpers ─────────────────────────────────────────────
function getDateRange(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);

  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

// ─── Server Actions ──────────────────────────────────────

/**
 * Menambah transaksi harian (INCOME / EXPENSE).
 */
export async function addTransaction(data: AddTransactionInput) {
  const transaction = await prisma.transaction.create({
    data: {
      type: data.type,
      amount: data.amount,
      category: data.category,
      description: data.description ?? null,
      date: data.date,
    },
  });

  revalidatePath("/");
  return transaction;
}

/**
 * Menghitung total pemasukan, pengeluaran, dan sisa saldo untuk tanggal tertentu.
 */
export async function getDailySummary(date: Date): Promise<DailySummary> {
  const { start, end } = getDateRange(date);

  const transactions = await prisma.transaction.findMany({
    where: {
      date: { gte: start, lte: end },
    },
  });

  const totalIncome = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
  };
}

/**
 * Mengambil 10 transaksi harian terbaru.
 */
export async function getRecentTransactions(
  date: Date
): Promise<TransactionItem[]> {
  const { start, end } = getDateRange(date);

  const transactions = await prisma.transaction.findMany({
    where: {
      date: { gte: start, lte: end },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return transactions.map((t) => ({
    id: t.id,
    type: t.type as TransactionType,
    amount: t.amount,
    category: t.category,
    description: t.description,
    date: t.date,
    createdAt: t.createdAt,
  }));
}

/**
 * Menghapus transaksi berdasarkan ID.
 */
export async function deleteTransaction(id: number) {
  await prisma.transaction.delete({ where: { id } });
  revalidatePath("/");
}