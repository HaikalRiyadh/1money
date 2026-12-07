import Constants from 'expo-constants';
import { NativeModules } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { resolveDefaultApiBase } from '../config';
import {
  SqliteLike,
  Transaction,
  TransactionType,
  LedgerTransactionType,
  SavingsGoal,
  SyncStatus,
  addTransactionToDb,
  clearPendingDeleteInDb,
  deleteTransactionFromDb,
  getAllGoalsFromDb,
  getAllTransactionsFromDb,
  getPendingCreatesFromDb,
  getPendingDeletesFromDb,
  initSchema,
  promotePendingCreateInDb,
  syncGoalsInDb,
  syncTransactionsInDb,
} from './storage';
import type { SyncStore } from '../services/api';

export type {
  Transaction,
  TransactionType,
  LedgerTransactionType,
  SavingsGoal,
  SyncStatus,
  SqliteLike,
};

export interface GlassPreference {
  blur: number;
  opacity: number;
  tint: string;
}

export const DEFAULT_MOBILE_GLASS: GlassPreference = {
  blur: 42,
  opacity: 0.72,
  tint: '#f8f5ef',
};

let db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('1money.db');
  }
  return db;
}

export function initDatabase(): void {
  initSchema(getDb() as unknown as SqliteLike);
}

function getDetectedHostUri(): string | null {
  try {
    const expoHost =
      Constants.expoConfig?.hostUri ??
      (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig
        ?.debuggerHost;
    if (expoHost) return expoHost;
    const scriptUrl = (NativeModules as { SourceCode?: { scriptURL?: string } })
      ?.SourceCode?.scriptURL;
    return scriptUrl ?? null;
  } catch {
    return null;
  }
}

export function getDefaultApiBase(): string {
  return resolveDefaultApiBase(getDetectedHostUri());
}

export function getApiBaseUrl(): string {
  const detectedDefault = getDefaultApiBase();
  try {
    const database = getDb();
    const row = database.getFirstSync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      ['api_base_url']
    );
    return row?.value || detectedDefault;
  } catch {
    return detectedDefault;
  }
}

export function setApiBaseUrl(url: string): void {
  try {
    const database = getDb();
    database.runSync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      ['api_base_url', url.trim()]
    );
  } catch (err) {
    console.error('Failed to set API base URL:', err);
  }
}

export function clearApiBaseUrl(): void {
  try {
    const database = getDb();
    database.runSync('DELETE FROM settings WHERE key = ?', ['api_base_url']);
  } catch (err) {
    console.error('Failed to clear API base URL:', err);
  }
}

export function getThemePreference(): 'light' | 'dark' {
  try {
    const row = getDb().getFirstSync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      ['ui_theme']
    );
    return row?.value === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function setThemePreference(theme: 'light' | 'dark'): void {
  try {
    getDb().runSync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      ['ui_theme', theme]
    );
  } catch (err) {
    console.error('Failed to save theme preference:', err);
  }
}

export function getGlassPreference(): GlassPreference {
  try {
    const row = getDb().getFirstSync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      ['ui_glass']
    );
    if (!row?.value) return DEFAULT_MOBILE_GLASS;
    const parsed = JSON.parse(row.value);
    return {
      blur: typeof parsed.blur === 'number' ? parsed.blur : DEFAULT_MOBILE_GLASS.blur,
      opacity: typeof parsed.opacity === 'number' ? parsed.opacity : DEFAULT_MOBILE_GLASS.opacity,
      tint: typeof parsed.tint === 'string' ? parsed.tint : DEFAULT_MOBILE_GLASS.tint,
    };
  } catch {
    return DEFAULT_MOBILE_GLASS;
  }
}

export function setGlassPreference(glass: GlassPreference): void {
  try {
    getDb().runSync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      ['ui_glass', JSON.stringify(glass)]
    );
  } catch (err) {
    console.error('Failed to save glass preference:', err);
  }
}

export function getAllTransactions(): Transaction[] {
  return getAllTransactionsFromDb(getDb() as unknown as SqliteLike);
}

export function getAllGoals(): SavingsGoal[] {
  return getAllGoalsFromDb(getDb() as unknown as SqliteLike);
}

export function addTransaction(
  tx: Omit<Transaction, 'id' | 'createdAt' | 'syncStatus'>,
  syncStatus: SyncStatus = 'PENDING_CREATE',
  explicitId?: number,
  explicitCreatedAt?: string
): Transaction {
  return addTransactionToDb(
    getDb() as unknown as SqliteLike,
    tx,
    syncStatus,
    explicitId,
    explicitCreatedAt
  );
}

export function deleteTransaction(id: number, queueIfSynced = true): void {
  deleteTransactionFromDb(getDb() as unknown as SqliteLike, id, queueIfSynced);
}

export function createLocalSyncStore(): SyncStore {
  const sqlite = getDb() as unknown as SqliteLike;
  return {
    getPendingDeletes: () => getPendingDeletesFromDb(sqlite),
    clearPendingDelete: (id: number) => clearPendingDeleteInDb(sqlite, id),
    getPendingCreates: () => getPendingCreatesFromDb(sqlite),
    promotePendingCreate: (localId: number, remoteTx: Transaction) =>
      promotePendingCreateInDb(sqlite, localId, remoteTx),
    syncTransactions: (rows: Transaction[]) => syncTransactionsInDb(sqlite, rows),
    syncGoals: (goals: SavingsGoal[]) => syncGoalsInDb(sqlite, goals),
  };
}
