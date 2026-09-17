import DashboardClient from "@/components/DashboardClient";

export default function Home() {
  const today = new Date();

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-800 font-sans">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100">
            Catatan Keuangan Harian
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-300">
            Catat pemasukan dan pengeluaran harian Anda dengan mudah
          </p>
        </header>

        <main className="space-y-8">
          <DashboardClient date={today} />
        </main>
      </div>
    </div>
  );
}
