"use server";

import { prisma } from "@/lib/prisma";
import {
  type AddTransactionInput,
  type LedgerTransactionType,
  type TransactionItem,
  computeLedgerTotals,
  validateTransactionId,
  validateTransactionInput,
} from "@/lib/validation";
import { revalidatePath } from "next/cache";

/**
 * Menambah transaksi harian reguler (INCOME / EXPENSE).
 */
export async function addTransaction(data: AddTransactionInput) {
  const validated = validateTransactionInput(data);
  const transaction = await prisma.transaction.create({
    data: validated,
  });

  revalidatePath("/");
  return transaction;
}

/**
 * Mengambil seluruh riwayat transaksi (termasuk mutasi Savings Goal) untuk Glass Workspace.
 */
export async function getAllTransactions(): Promise<TransactionItem[]> {
  const transactions = await prisma.transaction.findMany({
    include: {
      goal: {
        select: { name: true },
      },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  return transactions.map((t) => ({
    id: t.id,
    type: t.type as LedgerTransactionType,
    amount: t.amount,
    category: t.category,
    description: t.description,
    date: t.date,
    createdAt: t.createdAt,
    goalId: t.goalId,
    goalName: t.goal?.name ?? null,
  }));
}

/**
 * Menghapus transaksi berdasarkan ID sekaligus menyelaraskan saldo goal jika transaksi merupakan mutasi tabungan.
 */
export async function deleteTransaction(id: number) {
  const validId = validateTransactionId(id);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: { id: validId },
    });
    if (!existing) {
      throw new Error("Transaksi tidak ditemukan");
    }

    if (existing.goalId) {
      const goal = await tx.savingsGoal.findUnique({
        where: { id: existing.goalId },
      });

      if (goal) {
        if (existing.type === "GOAL_ALLOCATE") {
          await tx.savingsGoal.update({
            where: { id: goal.id },
            data: { saved: Math.max(0, goal.saved - existing.amount) },
          });
        } else if (existing.type === "GOAL_RELEASE") {
          const [allTx, allGoals] = await Promise.all([
            tx.transaction.findMany({ select: { type: true, amount: true } }),
            tx.savingsGoal.findMany({ select: { saved: true } }),
          ]);
          const { availableBalance } = computeLedgerTotals(allTx, allGoals);
          if (existing.amount > availableBalance) {
            throw new Error(
              "Saldo bebas tidak mencukupi untuk membatalkan penarikan tabungan ini"
            );
          }
          await tx.savingsGoal.update({
            where: { id: goal.id },
            data: { saved: goal.saved + existing.amount },
          });
        } else if (existing.type === "GOAL_SPEND") {
          await tx.savingsGoal.update({
            where: { id: goal.id },
            data: { saved: goal.saved + existing.amount },
          });
        }
      }
    }

    await tx.transaction.delete({ where: { id: validId } });
  });

  revalidatePath("/");
}
