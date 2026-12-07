export type TransactionType = 'INCOME' | 'EXPENSE';
export type LedgerTransactionType =
  | TransactionType
  | 'GOAL_ALLOCATE'
  | 'GOAL_RELEASE'
  | 'GOAL_SPEND';
export type SyncStatus = 'SYNCED' | 'PENDING_CREATE';

export interface Transaction {
  id: number;
  type: LedgerTransactionType;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  goalId?: number | null;
  goalName?: string | null;
  syncStatus?: SyncStatus;
}

export interface SavingsGoal {
  id: number;
  name: string;
  saved: number;
  target: number;
  color?: string | null;
}

export interface SqliteLike {
  execSync(sql: string): void;
  runSync(sql: string, params?: unknown[]): { lastInsertRowId: number; changes: number };
  getFirstSync<T>(sql: string, params?: unknown[]): T | null;
  getAllSync<T>(sql: string, params?: unknown[]): T[];
  withTransactionSync(fn: () => void): void;
}

export function initSchema(db: SqliteLike): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      saved REAL NOT NULL DEFAULT 0,
      target REAL NOT NULL,
      color TEXT DEFAULT '#326b54'
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'GOAL_ALLOCATE', 'GOAL_RELEASE', 'GOAL_SPEND')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      goalId INTEGER,
      goalName TEXT,
      syncStatus TEXT NOT NULL DEFAULT 'SYNCED'
    );
    CREATE TABLE IF NOT EXISTS pending_deletes (
      id INTEGER PRIMARY KEY
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
  `);

  const tableDef = db.getFirstSync<{ sql: string }>(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'transactions'"
  );
  const columns = db.getAllSync<{ name: string }>('PRAGMA table_info(transactions)');
  const hasSyncStatus = columns.some((col) => col.name === 'syncStatus');
  const hasGoalId = columns.some((col) => col.name === 'goalId');
  const hasGoalTypes = tableDef?.sql?.includes('GOAL_ALLOCATE') ?? false;

  if (!hasSyncStatus || !hasGoalId || !hasGoalTypes) {
    const selectSync = hasSyncStatus ? 'syncStatus' : "'SYNCED'";
    const selectGoalId = hasGoalId ? 'goalId' : 'NULL';
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE transactions_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'GOAL_ALLOCATE', 'GOAL_RELEASE', 'GOAL_SPEND')),
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL,
          createdAt TEXT NOT NULL DEFAULT (datetime('now')),
          goalId INTEGER,
          goalName TEXT,
          syncStatus TEXT NOT NULL DEFAULT 'SYNCED'
        );
        INSERT INTO transactions_v2 (id, type, amount, category, description, date, createdAt, goalId, syncStatus)
        SELECT id, type, amount, category, description, date, createdAt, ${selectGoalId}, ${selectSync} FROM transactions;
        DROP TABLE transactions;
        ALTER TABLE transactions_v2 RENAME TO transactions;
        CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
      `);
    });
  }
}

export function getAllTransactionsFromDb(db: SqliteLike): Transaction[] {
  return db.getAllSync<Transaction>(
    'SELECT * FROM transactions ORDER BY date DESC, id DESC'
  );
}

export function getAllGoalsFromDb(db: SqliteLike): SavingsGoal[] {
  return db.getAllSync<SavingsGoal>(
    'SELECT * FROM savings_goals ORDER BY id ASC'
  );
}

export function syncGoalsInDb(db: SqliteLike, goals: SavingsGoal[]): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM savings_goals');
    for (const g of goals) {
      db.runSync(
        'INSERT INTO savings_goals (id, name, saved, target, color) VALUES (?, ?, ?, ?, ?)',
        [g.id, g.name, g.saved, g.target, g.color || '#326b54']
      );
    }
  });
}

export function addTransactionToDb(
  db: SqliteLike,
  tx: Omit<Transaction, 'id' | 'createdAt' | 'syncStatus'>,
  syncStatus: SyncStatus = 'SYNCED',
  explicitId?: number,
  explicitCreatedAt?: string
): Transaction {
  const createdAt = explicitCreatedAt || new Date().toISOString();

  if (syncStatus === 'PENDING_CREATE' && explicitId === undefined) {
    const minRow = db.getFirstSync<{ minId: number | null }>(
      'SELECT MIN(id) AS minId FROM transactions'
    );
    const nextTempId = Math.min(0, minRow?.minId ?? 0) - 1;
    db.runSync(
      `INSERT INTO transactions (id, type, amount, category, description, date, createdAt, goalId, goalName, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nextTempId,
        tx.type,
        tx.amount,
        tx.category,
        tx.description,
        tx.date,
        createdAt,
        tx.goalId ?? null,
        tx.goalName ?? null,
        syncStatus,
      ]
    );
    return {
      id: nextTempId,
      ...tx,
      createdAt,
      syncStatus,
    };
  }

  if (explicitId !== undefined) {
    db.runSync(
      `INSERT OR REPLACE INTO transactions (id, type, amount, category, description, date, createdAt, goalId, goalName, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        explicitId,
        tx.type,
        tx.amount,
        tx.category,
        tx.description,
        tx.date,
        createdAt,
        tx.goalId ?? null,
        tx.goalName ?? null,
        syncStatus,
      ]
    );
    return {
      id: explicitId,
      ...tx,
      createdAt,
      syncStatus,
    };
  }

  const result = db.runSync(
    `INSERT INTO transactions (type, amount, category, description, date, createdAt, goalId, goalName, syncStatus)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tx.type,
      tx.amount,
      tx.category,
      tx.description,
      tx.date,
      createdAt,
      tx.goalId ?? null,
      tx.goalName ?? null,
      syncStatus,
    ]
  );
  return {
    id: result.lastInsertRowId,
    ...tx,
    createdAt,
    syncStatus,
  };
}

export function deleteTransactionFromDb(
  db: SqliteLike,
  id: number,
  queueIfSynced = true
): void {
  db.withTransactionSync(() => {
    if (queueIfSynced) {
      const existing = db.getFirstSync<{ syncStatus: SyncStatus }>(
        'SELECT syncStatus FROM transactions WHERE id = ?',
        [id]
      );
      if (existing?.syncStatus === 'SYNCED') {
        db.runSync('INSERT OR IGNORE INTO pending_deletes (id) VALUES (?)', [id]);
      }
    }
    db.runSync('DELETE FROM transactions WHERE id = ?', [id]);
  });
}

export function syncTransactionsInDb(
  db: SqliteLike,
  remoteTransactions: Transaction[]
): void {
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM transactions WHERE syncStatus = 'SYNCED'");
    for (const tx of remoteTransactions) {
      db.runSync(
        `INSERT OR REPLACE INTO transactions (id, type, amount, category, description, date, createdAt, goalId, goalName, syncStatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED')`,
        [
          tx.id,
          tx.type,
          tx.amount,
          tx.category,
          tx.description || '',
          tx.date,
          tx.createdAt || new Date().toISOString(),
          tx.goalId ?? null,
          tx.goalName ?? null,
        ]
      );
    }
  });
}

export function getPendingCreatesFromDb(db: SqliteLike): Transaction[] {
  return db.getAllSync<Transaction>(
    "SELECT * FROM transactions WHERE syncStatus = 'PENDING_CREATE' ORDER BY id DESC"
  );
}

export function promotePendingCreateInDb(
  db: SqliteLike,
  localId: number,
  remoteTx: Transaction
): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM transactions WHERE id = ?', [localId]);
    db.runSync(
      `INSERT OR REPLACE INTO transactions (id, type, amount, category, description, date, createdAt, goalId, goalName, syncStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED')`,
      [
        remoteTx.id,
        remoteTx.type,
        remoteTx.amount,
        remoteTx.category,
        remoteTx.description || '',
        remoteTx.date,
        remoteTx.createdAt || new Date().toISOString(),
        remoteTx.goalId ?? null,
        remoteTx.goalName ?? null,
      ]
    );
  });
}

export function getPendingDeletesFromDb(db: SqliteLike): number[] {
  return db
    .getAllSync<{ id: number }>('SELECT id FROM pending_deletes ORDER BY id ASC')
    .map((r) => r.id);
}

export function clearPendingDeleteInDb(db: SqliteLike, id: number): void {
  db.runSync('DELETE FROM pending_deletes WHERE id = ?', [id]);
}
