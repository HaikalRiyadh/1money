import * as SQLite from 'expo-sqlite';

export type TransactionType = 'INCOME' | 'EXPENSE';

export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

let db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('1money.db');
  }
  return db;
}

export function initDatabase(): void {
  const database = getDb();
  database.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
  `);
}

export function getAllTransactions(): Transaction[] {
  const database = getDb();
  const rows = database.getAllSync<Transaction>(
    'SELECT * FROM transactions ORDER BY date DESC, id DESC'
  );
  return rows;
}

export function addTransaction(
  tx: Omit<Transaction, 'id' | 'createdAt'>
): Transaction {
  const database = getDb();
  const result = database.runSync(
    `INSERT INTO transactions (type, amount, category, description, date)
     VALUES (?, ?, ?, ?, ?)`,
    [tx.type, tx.amount, tx.category, tx.description, tx.date]
  );
  return {
    id: result.lastInsertRowId,
    ...tx,
    createdAt: new Date().toISOString(),
  };
}

export function deleteTransaction(id: number): void {
  const database = getDb();
  database.runSync('DELETE FROM transactions WHERE id = ?', [id]);
}

export function getMonthlySummary(month: string): {
  income: number;
  expense: number;
} {
  const database = getDb();
  const rows = database.getAllSync<{ type: TransactionType; amount: number }>(
    `SELECT type, amount FROM transactions WHERE date LIKE ?`,
    [`${month}%`]
  );
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.type === 'INCOME') income += row.amount;
    else expense += row.amount;
  }
  return { income, expense };
}