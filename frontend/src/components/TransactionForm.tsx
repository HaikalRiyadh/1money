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
      className="bg-gray-900/50 border border-white/5 rounded-xl p-4 sm:p-6 space-y-4"
    >
      {/* Toggle INCOME / EXPENSE */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setType("INCOME");
            setCategory("");
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
            type === "INCOME"
              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
              : "bg-gray-800/50 text-gray-400 border border-transparent hover:border-white/10"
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
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
            type === "EXPENSE"
              ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
              : "bg-gray-800/50 text-gray-400 border border-transparent hover:border-white/10"
          }`}
        >
          <ArrowDownCircle className="w-4 h-4" />
          Pengeluaran
        </button>
      </div>

      {/* Nominal */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">
          Nominal
        </label>
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            value={displayRupiah(amount)}
            onChange={(e) => setAmount(formatRupiahInput(e.target.value))}
            placeholder="0"
            className="w-full bg-gray-800/50 border border-white/5 rounded-lg px-4 py-2.5 text-white text-lg font-semibold placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors"
          />
        </div>
      </div>

      {/* Tanggal */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">
          Tanggal
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full bg-gray-800/50 border border-white/5 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500/50 transition-colors"
        />
      </div>

      {/* Kategori */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">
          Kategori
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {CATEGORIES[type].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                category === cat
                  ? type === "INCOME"
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                  : "bg-gray-800/50 text-gray-400 border border-transparent hover:border-white/10"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Deskripsi (opsional) */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5 font-medium">
          Deskripsi <span className="text-gray-500">(opsional)</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tambahkan catatan..."
          className="w-full bg-gray-800/50 border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500/50 transition-colors"
        />
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={!amount || !category || submitting}
        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white font-medium py-2.5 rounded-lg transition-all disabled:cursor-not-allowed"
      >
        <Plus className="w-4 h-4" />
        {submitting ? "Menyimpan..." : "Tambah Transaksi"}
      </button>
    </form>
  );
}
