"use server";

import { prisma } from "@/lib/prisma";
import {
  type GoalMutationKind,
  type SavingsGoalItem,
  computeLedgerTotals,
  validateGoalInput,
  validateGoalMutationInput,
  validateTransactionId,
} from "@/lib/validation";
import { revalidatePath } from "next/cache";

function formatGoalCaption(
  kind: GoalMutationKind,
  goalName: string,
  note: string | null
): string {
  const prefix =
    kind === "ALLOCATE"
      ? `Sisihkan ke ${goalName}`
      : kind === "RELEASE"
        ? `Tarik dari ${goalName}`
        : `Pakai ${goalName}`;
  return note ? `${prefix} · ${note}` : prefix;
}

export async function getSavingsGoals(): Promise<SavingsGoalItem[]> {
  const goals = await prisma.savingsGoal.findMany({
    orderBy: { createdAt: "asc" },
  });

  return goals.map((g) => ({
    id: g.id,
    name: g.name,
    saved: g.saved,
    target: g.target,
    color: g.color,
  }));
}

export async function createSavingsGoal(input: {
  name: string;
  target: number;
  initialSaved?: number;
  color?: string;
}): Promise<SavingsGoalItem> {
  const validated = validateGoalInput(input);

  const created = await prisma.$transaction(async (tx) => {
    if (validated.initialSaved > 0) {
      const [allTx, allGoals] = await Promise.all([
        tx.transaction.findMany({ select: { type: true, amount: true } }),
        tx.savingsGoal.findMany({ select: { saved: true } }),
      ]);
      const { availableBalance } = computeLedgerTotals(allTx, allGoals);
      if (validated.initialSaved > availableBalance) {
        throw new Error(
          `Saldo bebas tidak mencukupi untuk dana awal (tersedia Rp${Math.max(0, Math.round(availableBalance)).toLocaleString("id-ID")})`
        );
      }
    }

    const goal = await tx.savingsGoal.create({
      data: {
        name: validated.name,
        target: validated.target,
        saved: validated.initialSaved,
        color: validated.color,
      },
    });

    if (validated.initialSaved > 0) {
      await tx.transaction.create({
        data: {
          type: "GOAL_ALLOCATE",
          amount: validated.initialSaved,
          category: "Tabungan",
          description: `Alokasi awal ke ${validated.name}`,
          date: new Date(),
          goalId: goal.id,
        },
      });
    }

    return goal;
  });

  revalidatePath("/");
  return {
    id: created.id,
    name: created.name,
    saved: created.saved,
    target: created.target,
    color: created.color,
  };
}

export async function mutateSavingsGoal(input: {
  goalId: number;
  kind: GoalMutationKind;
  amount: number;
  category?: string;
  description?: string;
  date: Date;
}) {
  const validated = validateGoalMutationInput(input);

  await prisma.$transaction(async (tx) => {
    const goal = await tx.savingsGoal.findUnique({
      where: { id: validated.goalId },
    });
    if (!goal) {
      throw new Error("Target tabungan tidak ditemukan");
    }

    if (validated.kind === "ALLOCATE") {
      const [allTx, allGoals] = await Promise.all([
        tx.transaction.findMany({ select: { type: true, amount: true } }),
        tx.savingsGoal.findMany({ select: { saved: true } }),
      ]);
      const { availableBalance } = computeLedgerTotals(allTx, allGoals);
      if (validated.amount > availableBalance) {
        throw new Error(
          `Saldo bebas tidak mencukupi (tersedia Rp${Math.max(0, Math.round(availableBalance)).toLocaleString("id-ID")})`
        );
      }
      await tx.savingsGoal.update({
        where: { id: goal.id },
        data: { saved: goal.saved + validated.amount },
      });
    } else {
      if (validated.amount > goal.saved) {
        throw new Error(
          `Dana di ${goal.name} tidak mencukupi (tersimpan Rp${Math.round(goal.saved).toLocaleString("id-ID")})`
        );
      }
      await tx.savingsGoal.update({
        where: { id: goal.id },
        data: { saved: goal.saved - validated.amount },
      });
    }

    const txType =
      validated.kind === "ALLOCATE"
        ? "GOAL_ALLOCATE"
        : validated.kind === "RELEASE"
          ? "GOAL_RELEASE"
          : "GOAL_SPEND";

    await tx.transaction.create({
      data: {
        type: txType,
        amount: validated.amount,
        category: validated.category,
        description: formatGoalCaption(
          validated.kind,
          goal.name,
          validated.description
        ),
        date: validated.date,
        goalId: goal.id,
      },
    });
  });

  revalidatePath("/");
}

export async function deleteSavingsGoal(goalId: number) {
  const validId = validateTransactionId(goalId);

  await prisma.$transaction(async (tx) => {
    const goal = await tx.savingsGoal.findUnique({
      where: { id: validId },
    });
    if (!goal) {
      throw new Error("Target tabungan tidak ditemukan");
    }

    if (goal.saved > 0) {
      await tx.transaction.create({
        data: {
          type: "GOAL_RELEASE",
          amount: goal.saved,
          category: "Tabungan",
          description: `Tutup target ${goal.name} (dana dikembalikan ke saldo)`,
          date: new Date(),
          goalId: null,
        },
      });
    }

    await tx.savingsGoal.delete({ where: { id: validId } });
  });

  revalidatePath("/");
}
