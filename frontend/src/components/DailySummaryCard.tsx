"use client";

import { useEffect, useState } from "react";
import { getDailySummary, DailySummary } from "@/actions/transactions";
import { Wallet, TrendingUp, TrendingDown } from "lucide-react";

type Props = {
  date: Date;
  refreshKey?: number;
};

export default function DailySummaryCard({ date, refreshKey = 0 }: Props) {
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDailySummary(date).then((data) => {
      if (!active) return;
      setSummary(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [date, refreshKey]);

  const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 sm:h-28 rounded-2xl bg-slate-200/70 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-800"
          />
        ))}
      </div>
    );
  }

  if (!summary) return null;

  const isPositiveBalance = summary.balance >= 0;

  const cards = [
    {
      label: "Pemasukan",
      value: summary.totalIncome,
      icon: TrendingUp,
      cardClass: "bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/50",
      iconBg: "bg-emerald-500/15 dark:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400",
      labelClass: "text-emerald-700/90 dark:text-emerald-400/90",
      valueClass: "text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Pengeluaran",
      value: summary.totalExpense,
      icon: TrendingDown,
      cardClass: "bg-rose-50/80 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/50",
      iconBg: "bg-rose-500/15 dark:bg-rose-500/25 text-rose-600 dark:text-rose-400",
      labelClass: "text-rose-700/90 dark:text-rose-400/90",
      valueClass: "text-rose-700 dark:text-rose-300",
    },
    {
      label: "Total Saldo",
      value: summary.balance,
      icon: Wallet,
      cardClass: isPositiveBalance
        ? "bg-indigo-50/80 dark:bg-indigo-950/25 border-indigo-200 dark:border-indigo-800/50"
        : "bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/50",
      iconBg: isPositiveBalance
        ? "bg-indigo-500/15 dark:bg-indigo-500/25 text-indigo-600 dark:text-indigo-400"
        : "bg-amber-500/15 dark:bg-amber-500/25 text-amber-600 dark:text-amber-400",
      labelClass: isPositiveBalance
        ? "text-indigo-700/90 dark:text-indigo-400/90"
        : "text-amber-700/90 dark:text-amber-400/90",
      valueClass: isPositiveBalance
        ? "text-indigo-700 dark:text-indigo-300"
        : "text-amber-700 dark:text-amber-300",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`${card.cardClass} rounded-2xl p-4 sm:p-5 border shadow-xs transition-all duration-200`}
        >
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.iconBg}`}>
              <card.icon className="w-4 h-4" />
            </div>
            <span className={`text-xs font-semibold uppercase tracking-wider ${card.labelClass}`}>
              {card.label}
            </span>
          </div>
          <p className={`text-xl sm:text-2xl font-extrabold tracking-tight ${card.valueClass}`}>
            {formatRupiah(card.value)}
          </p>
        </div>
      ))}
    </div>
  );
}