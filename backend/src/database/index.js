const path = require('path');
const Database = require('better-sqlite3');

let db = null;
let currentDbPath = null;

function getDb(dbPath) {
  const resolvedPath =
    dbPath || currentDbPath || process.env.DB_PATH || path.join(__dirname, '../../database/1money.db');
  if (db && dbPath && dbPath !== currentDbPath) {
    db.close();
    db = null;
  }
  if (!db) {
    db = new Database(resolvedPath);
    currentDbPath = resolvedPath;
    if (resolvedPath !== ':memory:') {
      db.pragma('journal_mode = WAL');
    }
  }
  return db;
}

function initDB(dbPath) {
  const database = getDb(dbPath);
  database.pragma('foreign_keys = ON');

  database.exec(`
    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      saved REAL NOT NULL DEFAULT 0,
      target REAL NOT NULL,
      color TEXT DEFAULT '#326b54',
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'GOAL_ALLOCATE', 'GOAL_RELEASE', 'GOAL_SPEND')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      goalId INTEGER REFERENCES savings_goals(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
  `);

  const tableDef = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'transactions'")
    .get();
  if (tableDef && (!tableDef.sql.includes('GOAL_ALLOCATE') || !tableDef.sql.includes('goalId'))) {
    database.transaction(() => {
      database.exec(`
        CREATE TABLE transactions_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'GOAL_ALLOCATE', 'GOAL_RELEASE', 'GOAL_SPEND')),
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL,
          createdAt TEXT NOT NULL DEFAULT (datetime('now')),
          goalId INTEGER REFERENCES savings_goals(id) ON DELETE SET NULL
        );
        INSERT INTO transactions_migrated (id, type, amount, category, description, date, createdAt)
        SELECT id, type, amount, category, description, date, createdAt FROM transactions;
        DROP TABLE transactions;
        ALTER TABLE transactions_migrated RENAME TO transactions;
        CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
      `);
    })();
  }

  return database;
}

function getLedgerTotals(database) {
  const cashRow = database
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN type IN ('EXPENSE', 'GOAL_SPEND') THEN amount ELSE 0 END), 0) AS outflow
       FROM transactions`
    )
    .get();
  const goalRow = database
    .prepare('SELECT COALESCE(SUM(saved), 0) AS totalAllocated FROM savings_goals')
    .get();

  const totalCash = (cashRow?.income ?? 0) - (cashRow?.outflow ?? 0);
  const totalAllocated = goalRow?.totalAllocated ?? 0;

  return {
    totalCash,
    totalAllocated,
    availableBalance: totalCash - totalAllocated,
  };
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
    currentDbPath = null;
  }
}

module.exports = { initDB, getDb, closeDb, getLedgerTotals };
