"use client";

import { useState } from "react";
import { addTransaction } from "@/actions/transactions";
import { type TransactionType } from "@/lib/validation";
import { Plus, ArrowUpCircle, ArrowDownCircle } from "lucide-react";

export const TRANSACTION_CATEGORIES = {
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
  onSuccess?: () => void | Promise<void>;
  date: string;
  onDateChange: (date: string) => void;
};

export default function TransactionForm({ onSuccess, date, onDateChange }: Props) {
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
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
      await onSuccess?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan transaksi. Coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-card text-card-foreground border border-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm transition-colors"
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {error}
        </div>
      )}

      {/* Toggle INCOME / EXPENSE */}
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-secondary rounded-xl">
        <button
          type="button"
          onClick={() => {
            setType("INCOME");
            setCategory("");
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
            type === "INCOME"
              ? "bg-emerald-700 text-white shadow-sm"
              : "text-muted-foreground hover:text-foreground"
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
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
            type === "EXPENSE"
              ? "bg-rose-600 text-white shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ArrowDownCircle className="w-4 h-4" />
          Pengeluaran
        </button>
      </div>

      {/* Nominal */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
          Nominal
        </label>
        <div className="relative flex items-center">
          <span className="absolute left-4 text-muted-foreground font-bold text-lg select-none pointer-events-none">
            Rp
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={displayRupiah(amount)}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            placeholder="0"
            className="w-full bg-input/70 border border-border rounded-xl pl-12 pr-4 py-3 text-foreground text-xl font-bold placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* Tanggal */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
          Tanggal
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary transition-all dark:[color-scheme:dark] cursor-pointer"
        />
      </div>

      {/* Kategori */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
          Kategori
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {TRANSACTION_CATEGORIES[type].map((cat) => {
            const isSelected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  isSelected
                    ? type === "INCOME"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500 shadow-xs"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500 shadow-xs"
                    : "bg-secondary/70 hover:bg-secondary text-secondary-foreground border-border"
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
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
          Deskripsi <span className="lowercase font-normal">(opsional)</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tambahkan catatan (misal: Beli makan siang, transfer gaji...)"
          className="w-full bg-input/70 border border-border rounded-xl px-4 py-2.5 text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary transition-all"
        />
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={!amount || !category || submitting}
        className="w-full flex items-center justify-center gap-2 bg-primary hover:opacity-90 active:scale-[0.99] disabled:active:scale-100 text-primary-foreground font-semibold py-3 rounded-xl shadow-md disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none transition-all duration-150 cursor-pointer disabled:cursor-not-allowed"
      >
        <Plus className="w-5 h-5" />
        {submitting ? "Menyimpan Transaksi..." : "Tambah Transaksi"}
      </button>
    </form>
  );
}
