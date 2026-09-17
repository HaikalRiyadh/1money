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
      <div className="space-y-3 animate-pulse">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-16 rounded-xl bg-gray-800/40 border border-white/5"
          />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 text-sm">
          Belum ada transaksi pada tanggal ini
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {transactions.map((tx) => (
        <div
          key={tx.id}
          className="flex items-center gap-3 bg-gray-900/50 border border-white/5 rounded-xl px-4 py-3 group hover:border-white/10 transition-all"
        >
          {/* Icon Kategori */}
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg ${
              tx.type === "INCOME"
                ? "bg-emerald-500/10"
                : "bg-rose-500/10"
            }`}
          >
            {CATEGORY_ICONS[tx.category] || "📌"}
          </div>

          {/* Detail Transaksi */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-medium text-white truncate">
                {tx.category}
              </span>
              {tx.type === "INCOME" ? (
                <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <ArrowDownCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              )}
            </div>
            {tx.description && (
              <p className="text-xs text-gray-500 truncate mt-0.5">
                {tx.description}
              </p>
            )}
            <p className="text-xs text-gray-600 mt-0.5">
              {formatTime(tx.createdAt)}
            </p>
          </div>

          {/* Nominal */}
          <div className="text-right shrink-0">
            <p
              className={`text-sm font-semibold ${
                tx.type === "INCOME"
                  ? "text-emerald-400"
                  : "text-rose-400"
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
            className="p-2 rounded-lg text-gray-600 hover:text-rose-400 hover:bg-rose-500/10 transition-all opacity-0 group-hover:opacity-100 disabled:opacity-50"
            title="Hapus Transaksi"
            aria-label={`Hapus transaksi ${tx.category}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
