import WorkspaceDashboard from "@/components/WorkspaceDashboard";
import { getAllTransactions } from "@/actions/transactions";
import { getSavingsGoals } from "@/actions/goals";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [transactions, goals] = await Promise.all([
    getAllTransactions(),
    getSavingsGoals(),
  ]);
  const now = new Date();
  const periodLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(now);

  return (
    <WorkspaceDashboard
      initialTransactions={transactions}
      initialGoals={goals}
      periodLabel={periodLabel}
      initialNowIso={now.toISOString()}
    />
  );
}
