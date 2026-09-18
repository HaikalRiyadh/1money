"use client";

import { useState } from "react";
import { addTransaction, TransactionType } from "@/actions/transactions";
import { Plus, ArrowUpCircle, ArrowDownCircle } from "lucide-react";

const CATEGORIES = {
  INCOME: [
    "Gaji",
    "Freelance",
    "Investasi",
    "Bonus",
    "Hadiah",
    "Lainnya",
  ],
  EXPENSE: [
    "Makanan",
    "Transportasi",
    "Belanja",
    "Tagihan",
    "Hiburan",
    "Kesehatan",
    "Pendidikan",
    "Lainnya",
  ],
} as const;

type Props = {
  onSuccess?: () => void;
  date: string;
  onDateChange: (date: string) => void;
};

export default function TransactionForm({ onSuccess, date, onDateChange }: Props) {
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const formatRupiahInput = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    return cleaned;
  };

  const displayRupiah = (value: string) => {
    const num = parseInt(value.replace(/\D/g, ""), 10);
    if (isNaN(num)) return "";

    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !category) return;

    setSubmitting(true);
    try {
      await addTransaction({
        type,
        amount: parseInt(amount.replace(/\D/g, ""), 10),
        category,
        description: description || undefined,
        date: new Date(`${date}T00:00:00`),
      });
      setAmount("");
      setCategory("");
      setDescription("");
      onSuccess?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm transition-colors"
    >
      {/* Toggle INCOME / EXPENSE */}
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-zinc-800/80 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setType("INCOME");
            setCategory("");
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
            type === "INCOME"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <ArrowUpCircle className="w-4 h-4" />
          Pemasukan
        </button>
        <button
          type="button"
          onClick={() => {
            setType("EXPENSE");
            setCategory("");
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
            type === "EXPENSE"
              ? "bg-rose-600 text-white shadow-sm"
              : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <ArrowDownCircle className="w-4 h-4" />
          Pengeluaran
        </button>
      </div>

      {/* Nominal */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 uppercase tracking-wider">
          Nominal
        </label>
        <div className="relative flex items-center">
          <span className="absolute left-4 text-slate-400 dark:text-zinc-500 font-bold text-lg select-none pointer-events-none">
            Rp
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={displayRupiah(amount)}
            onChange={(e) => setAmount(formatRupiahInput(e.target.value))}
            placeholder="0"
            className="w-full bg-slate-50 dark:bg-zinc-800/60 border border-slate-300 dark:border-zinc-700 rounded-xl pl-12 pr-4 py-3 text-slate-900 dark:text-white text-xl font-bold placeholder-slate-400 dark:placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
      </div>

      {/* Tanggal */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 uppercase tracking-wider">
          Tanggal
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full bg-slate-50 dark:bg-zinc-800/60 border border-slate-300 dark:border-zinc-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all dark:[color-scheme:dark] cursor-pointer"
        />
      </div>

      {/* Kategori */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 uppercase tracking-wider">
          Kategori
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {CATEGORIES[type].map((cat) => {
            const isSelected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  isSelected
                    ? type === "INCOME"
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500 dark:border-emerald-500 shadow-xs"
                      : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-500 dark:border-rose-500 shadow-xs"
                    : "bg-slate-100 hover:bg-slate-200/70 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-slate-700 dark:text-zinc-300 border-slate-200/80 dark:border-zinc-700/60"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Deskripsi (opsional) */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 uppercase tracking-wider">
          Deskripsi <span className="text-slate-400 dark:text-zinc-500 lowercase font-normal">(opsional)</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tambahkan catatan (misal: Beli makan siang, transfer gaji...)"
          className="w-full bg-slate-50 dark:bg-zinc-800/60 border border-slate-300 dark:border-zinc-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        />
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={!amount || !category || submitting}
        className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:active:scale-100 text-white font-semibold py-3 rounded-xl shadow-md shadow-indigo-600/20 disabled:bg-slate-200 disabled:dark:bg-zinc-800 disabled:text-slate-400 disabled:dark:text-zinc-600 disabled:shadow-none transition-all duration-150 cursor-pointer disabled:cursor-not-allowed"
      >
        <Plus className="w-5 h-5" />
        {submitting ? "Menyimpan Transaksi..." : "Tambah Transaksi"}
      </button>
    </form>
  );
}
