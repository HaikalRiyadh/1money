import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SavingsGoal,
  Transaction,
  TransactionType,
  addTransaction as addTransactionLocal,
  createLocalSyncStore,
  deleteTransaction as deleteTransactionLocal,
  getAllGoals as getAllGoalsLocal,
  getAllTransactions as getAllTransactionsLocal,
  getApiBaseUrl,
  initDatabase,
} from '../db/database';
import {
  addTransactionToApi,
  createGoalOnApi,
  deleteGoalOnApi,
  deleteTransactionFromApi,
  isApiClientError,
  mutateGoalOnApi,
  syncOfflineAndFetch,
} from '../services/api';
import type { GoalMutationKind } from '../utils/workspace';

export type NewTransactionInput = {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
};

export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const refreshInFlightRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const run = (async () => {
      try {
        await syncOfflineAndFetch(getApiBaseUrl(), createLocalSyncStore());
        setTransactions(getAllTransactionsLocal());
        setGoals(getAllGoalsLocal());
        setIsOnline(true);
      } catch (err) {
        console.warn('Backend server unreachable, falling back to local SQLite:', err);
        setTransactions(getAllTransactionsLocal());
        setGoals(getAllGoalsLocal());
        setIsOnline(false);
      } finally {
        setLoaded(true);
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = run;
    return run;
  }, []);

  useEffect(() => {
    initDatabase();
    refresh();
  }, [refresh]);

  const add = useCallback(async (input: NewTransactionInput) => {
    let remoteTx: Transaction | null = null;
    try {
      remoteTx = await addTransactionToApi(getApiBaseUrl(), input);
    } catch (err) {
      console.warn('Failed to add to remote server, saving locally:', err);
      const localTx = addTransactionLocal(input, 'PENDING_CREATE');
      setTransactions((prev) => [localTx, ...prev]);
      setIsOnline(false);
      return localTx;
    }

    try {
      addTransactionLocal(
        {
          type: remoteTx.type,
          amount: remoteTx.amount,
          category: remoteTx.category,
          description: remoteTx.description,
          date: remoteTx.date,
        },
        'SYNCED',
        remoteTx.id,
        remoteTx.createdAt
      );
    } catch (cacheErr) {
      console.warn('Saved on server, but failed to update local SQLite cache:', cacheErr);
    }

    setTransactions((prev) => [remoteTx, ...prev]);
    setIsOnline(true);
    return remoteTx;
  }, []);

  const remove = useCallback(
    async (id: number) => {
      let deletedOnServer = id <= 0;
      if (id > 0) {
        try {
          await deleteTransactionFromApi(getApiBaseUrl(), id);
          deletedOnServer = true;
          setIsOnline(true);
        } catch (err) {
          if (isApiClientError(err)) {
            throw err;
          }
          console.warn('Failed to delete on remote server, queueing locally:', err);
          setIsOnline(false);
        }
      }
      deleteTransactionLocal(id, !deletedOnServer);
      if (deletedOnServer) {
        await refresh();
      } else {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
      }
    },
    [refresh]
  );

  const createGoal = useCallback(
    async (input: { name: string; target: number; initialSaved?: number }) => {
      const created = await createGoalOnApi(getApiBaseUrl(), input);
      await refresh();
      return created;
    },
    [refresh]
  );

  const mutateGoal = useCallback(
    async (
      goalId: number,
      input: {
        kind: GoalMutationKind;
        amount: number;
        category?: string;
        description?: string;
        date: string;
      }
    ) => {
      await mutateGoalOnApi(getApiBaseUrl(), goalId, input);
      await refresh();
    },
    [refresh]
  );

  const deleteGoal = useCallback(
    async (goalId: number) => {
      await deleteGoalOnApi(getApiBaseUrl(), goalId);
      await refresh();
    },
    [refresh]
  );

  return {
    transactions,
    goals,
    loaded,
    isOnline,
    refresh,
    add,
    remove,
    createGoal,
    mutateGoal,
    deleteGoal,
  };
}
