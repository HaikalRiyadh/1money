"use client";

import { useState } from "react";
import DailySummaryCard from "@/components/DailySummaryCard";
import TransactionForm from "@/components/TransactionForm";
import TransactionList from "@/components/TransactionList";

type Props = {
  date: Date;
};

const toDateInputValue = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function DashboardClient({ date }: Props) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() =>
    toDateInputValue(date)
  );
  const selectedDateValue = new Date(`${selectedDate}T00:00:00`);

  return (
    <>
      <DailySummaryCard date={selectedDateValue} refreshKey={refreshKey} />
      <TransactionForm
        date={selectedDate}
        onDateChange={setSelectedDate}
        onSuccess={() => setRefreshKey((k) => k + 1)}
      />
      <TransactionList date={selectedDate} refreshKey={refreshKey} />
    </>
  );
}
