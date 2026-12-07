import type { SavingsGoal, Transaction } from '../db/storage';
import type { GoalMutationKind } from '../utils/workspace';

export class ApiHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export function isApiClientError(err: unknown): boolean {
  return err instanceof ApiHttpError && err.status >= 400 && err.status < 500;
}

async function throwApiError(res: Response): Promise<never> {
  const errData = await res.json().catch(() => null);
  throw new ApiHttpError(errData?.error || `HTTP error ${res.status}`, res.status);
}

export interface SyncStore {
  getPendingDeletes(): number[];
  clearPendingDelete(id: number): void;
  getPendingCreates(): Transaction[];
  promotePendingCreate(localId: number, remoteTx: Transaction): void;
  syncTransactions(remoteTransactions: Transaction[]): void;
  syncGoals?(remoteGoals: SavingsGoal[]): void;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...options.headers,
      },
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkServerHealth(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/health`, {}, 2500);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchTransactionsFromApi(
  baseUrl: string,
  month?: string
): Promise<Transaction[]> {
  const url = month
    ? `${baseUrl}/api/transactions?month=${encodeURIComponent(month)}`
    : `${baseUrl}/api/transactions`;

  const res = await fetchWithTimeout(url, {}, 4000);
  if (!res.ok) {
    await throwApiError(res);
  }
  return await res.json();
}

export async function addTransactionToApi(
  baseUrl: string,
  tx: Omit<Transaction, 'id' | 'createdAt' | 'syncStatus'>
): Promise<Transaction> {
  const res = await fetchWithTimeout(
    `${baseUrl}/api/transactions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tx),
    },
    5000
  );

  if (!res.ok) {
    await throwApiError(res);
  }

  return await res.json();
}

export async function deleteTransactionFromApi(
  baseUrl: string,
  id: number
): Promise<void> {
  const res = await fetchWithTimeout(
    `${baseUrl}/api/transactions/${id}`,
    { method: 'DELETE' },
    5000
  );

  if (!res.ok && res.status !== 404) {
    await throwApiError(res);
  }
}

export async function fetchGoalsFromApi(baseUrl: string): Promise<SavingsGoal[]> {
  const res = await fetchWithTimeout(`${baseUrl}/api/goals`, {}, 4000);
  if (!res.ok) {
    await throwApiError(res);
  }
  return await res.json();
}

export async function createGoalOnApi(
  baseUrl: string,
  input: { name: string; target: number; initialSaved?: number; color?: string }
): Promise<SavingsGoal> {
  const res = await fetchWithTimeout(
    `${baseUrl}/api/goals`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    5000
  );
  if (!res.ok) {
    await throwApiError(res);
  }
  return await res.json();
}

export async function mutateGoalOnApi(
  baseUrl: string,
  goalId: number,
  input: {
    kind: GoalMutationKind;
    amount: number;
    category?: string;
    description?: string;
    date: string;
  }
): Promise<void> {
  const res = await fetchWithTimeout(
    `${baseUrl}/api/goals/${goalId}/mutate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    5000
  );
  if (!res.ok) {
    await throwApiError(res);
  }
}

export async function deleteGoalOnApi(baseUrl: string, goalId: number): Promise<void> {
  const res = await fetchWithTimeout(
    `${baseUrl}/api/goals/${goalId}`,
    { method: 'DELETE' },
    5000
  );
  if (!res.ok && res.status !== 404) {
    await throwApiError(res);
  }
}

export async function syncOfflineAndFetch(
  baseUrl: string,
  store: SyncStore
): Promise<Transaction[]> {
  for (const id of store.getPendingDeletes()) {
    try {
      await deleteTransactionFromApi(baseUrl, id);
    } catch (err) {
      if (!isApiClientError(err)) throw err;
    }
    store.clearPendingDelete(id);
  }

  for (const pending of store.getPendingCreates()) {
    const created = await addTransactionToApi(baseUrl, {
      type: pending.type,
      amount: pending.amount,
      category: pending.category,
      description: pending.description,
      date: pending.date,
    });
    store.promotePendingCreate(pending.id, created);
  }

  const remoteData = await fetchTransactionsFromApi(baseUrl);
  store.syncTransactions(remoteData);

  if (store.syncGoals) {
    try {
      const remoteGoals = await fetchGoalsFromApi(baseUrl);
      store.syncGoals(remoteGoals);
    } catch (err) {
      console.warn('Skipped goals sync:', err);
    }
  }

  return remoteData;
}
