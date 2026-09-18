"use client";

import { useEffect, useState } from "react";
import { getRecentTransactions, deleteTransaction, TransactionItem } from "@/actions/transactions";
import { Trash2, ArrowUpCircle, ArrowDownCircle } from "lucide-react";

const CATEGORY_ICONS: Record<string, string> = {
  Gaji: "💰",
  Freelance: "💻",
  Investasi: "📈",
  Bonus: "🎉",
  Hadiah: "🎁",
  Makanan: "🍽️",
  Transportasi: "🚗",
  Belanja: "🛍️",
  Tagihan: "📄",
  Hiburan: "🎬",
  Kesehatan: "💊",
  Pendidikan: "📚",
};

type Props = {
  date: string;
  refreshKey?: number;
};

export default function TransactionList({ date, refreshKey = 0 }: Props) {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    const loadTransactions = async () => {
      try {
        const data = await getRecentTransactions(new Date(`${date}T00:00:00`));
        if (!active) return;
        setTransactions(data);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadTransactions();
    return () => {
      active = false;
    };
  }, [date, refreshKey]);

  const handleDelete = async (id: number) => {
    if (typeof window !== "undefined" && !window.confirm("Yakin ingin menghapus transaksi ini?")) {
      return;
    }
    setDeleting(id);
    try {
      await deleteTransaction(id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    } finally {
      setDeleting(null);
    }
  };

  const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);

  const formatTime = (date: Date) =>
    new Date(date).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-3 transition-colors">
        <div className="h-5 w-36 bg-slate-200 dark:bg-zinc-800 rounded-md animate-pulse mb-4" />
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-16 rounded-xl bg-slate-100 dark:bg-zinc-800/50 border border-slate-200/60 dark:border-zinc-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 sm:p-12 text-center shadow-sm transition-colors">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3 text-2xl">
          🍃
        </div>
        <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200 mb-1">
          Belum Ada Transaksi
        </h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-xs mx-auto">
          Belum ada pemasukan atau pengeluaran yang dicatat untuk tanggal ini.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 transition-colors">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800/80">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Riwayat Transaksi
        </h2>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
          {transactions.length} Transaksi
        </span>
      </div>

      <div className="space-y-2.5">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="flex items-center gap-3.5 p-3 sm:p-3.5 rounded-xl border border-slate-200/70 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/40 hover:bg-slate-50 dark:hover:bg-zinc-800/70 group transition-all"
          >
            {/* Icon Kategori */}
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 shadow-2xs ${
                tx.type === "INCOME"
                  ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300"
              }`}
            >
              {CATEGORY_ICONS[tx.category] || "📌"}
            </div>

            {/* Detail Transaksi */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {tx.category}
                </span>
                {tx.type === "INCOME" ? (
                  <ArrowUpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ArrowDownCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
              </div>
              {tx.description && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 truncate mt-0.5">
                  {tx.description}
                </p>
              )}
              <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                {formatTime(tx.createdAt)}
              </p>
            </div>

            {/* Nominal */}
            <div className="text-right shrink-0">
              <p
                className={`text-sm sm:text-base font-extrabold tracking-tight ${
                  tx.type === "INCOME"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {tx.type === "INCOME" ? "+" : "-"}
                {formatRupiah(tx.amount)}
              </p>
            </div>

            {/* Hapus */}
            <button
              onClick={() => handleDelete(tx.id)}
              disabled={deleting === tx.id}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 disabled:opacity-50 cursor-pointer"
              title="Hapus Transaksi"
              aria-label={`Hapus transaksi ${tx.category}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

