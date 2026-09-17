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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl bg-gray-800/40 border border-white/5"
          />
        ))}
      </div>
    );
  }

  if (!summary) return null;

  const cards = [
    {
      label: "Pemasukan",
      value: summary.totalIncome,
      icon: TrendingUp,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Pengeluaran",
      value: summary.totalExpense,
      icon: TrendingDown,
      color: "text-rose-400",
      bg: "bg-rose-500/10",
    },
    {
      label: "Sisa Saldo",
      value: summary.balance,
      icon: Wallet,
      color: summary.balance >= 0 ? "text-blue-400" : "text-rose-400",
      bg: "bg-blue-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className={`${card.bg} rounded-xl p-4 border border-white/5`}
        >
          <div className="flex items-center gap-2 mb-2">
            <card.icon className={`w-4 h-4 ${card.color}`} />
            <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">
              {card.label}
            </span>
          </div>
          <p className={`text-lg sm:text-xl font-bold ${card.color}`}>
            {formatRupiah(card.value)}
          </p>
        </div>
      ))}
    </div>
  );
}