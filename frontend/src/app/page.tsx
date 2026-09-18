import DashboardClient from "@/components/DashboardClient";
import ThemeToggle from "@/components/ThemeToggle";
import { WalletCards } from "lucide-react";

export default function Home() {
  const today = new Date();

  return (
    <div className="min-h-screen font-sans">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Header dengan Branding & Theme Toggle */}
        <header className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <WalletCards className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Catatan Keuangan
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                Kelola pemasukan dan pengeluaran harian dengan mudah
              </p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        {/* Dashboard Content */}
        <main className="space-y-6">
          <DashboardClient date={today} />
        </main>
      </div>
    </div>
  );
}

