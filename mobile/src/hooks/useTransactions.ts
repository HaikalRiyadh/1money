import { useCallback, useEffect, useState } from 'react';
import {
  Transaction,
  TransactionType,
  addTransaction,
  deleteTransaction,
  getAllTransactions,
  getMonthlySummary,
  initDatabase,
} from '../db/database';

export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    const all = getAllTransactions();
    setTransactions(all);
  }, []);

  useEffect(() => {
    initDatabase();
    refresh();
    setLoaded(true);
  }, [refresh]);

  const add = useCallback(
    (input: {
      type: TransactionType;
      amount: number;
      category: string;
      description: string;
      date: string;
    }) => {
      const tx = addTransaction(input);
      setTransactions((prev) => [tx, ...prev]);
      return tx;
    },
    []
  );

  const remove = useCallback((id: number) => {
    deleteTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const summary = useCallback(
    (month: string) => getMonthlySummary(month),
    []
  );

  const incomeTotal = transactions
    .filter((t) => t.type === 'INCOME')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenseTotal = transactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = incomeTotal - expenseTotal;

  return {
    transactions,
    loaded,
    refresh,
    add,
    remove,
    summary,
    incomeTotal,
    expenseTotal,
    balance,
  };
}