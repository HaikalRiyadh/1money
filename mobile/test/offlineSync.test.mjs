import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BetterSqlite3 = require('../../backend/node_modules/better-sqlite3');

import { formatRupiah, formatNumberDots } from '../src/utils/format.ts';
import {
  initSchema,
  getAllTransactionsFromDb,
  addTransactionToDb,
  deleteTransactionFromDb,
  syncTransactionsInDb,
  getPendingCreatesFromDb,
  getPendingDeletesFromDb,
  promotePendingCreateInDb,
  clearPendingDeleteInDb,
} from '../src/db/storage.ts';
import {
  deleteTransactionFromApi,
  isApiClientError,
  syncOfflineAndFetch,
} from '../src/services/api.ts';

function createMemorySqliteAdapter() {
  const raw = new BetterSqlite3(':memory:');
  return {
    raw,
    execSync(sql) {
      raw.exec(sql);
    },
    runSync(sql, params = []) {
      const info = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(info.lastInsertRowid), changes: info.changes };
    },
    getFirstSync(sql, params = []) {
      return raw.prepare(sql).get(...params) ?? null;
    },
    getAllSync(sql, params = []) {
      return raw.prepare(sql).all(...params);
    },
    withTransactionSync(fn) {
      raw.transaction(fn)();
    },
  };
}

test('formatRupiah formats positive, zero, and negative amounts cleanly', () => {
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(50000), 'Rp50.000');
  assert.equal(formatRupiah(-15000), '-Rp15.000');
  assert.equal(formatNumberDots('1250000'), '1.250.000');
});

test('initSchema migrates legacy transactions table missing syncStatus column', () => {
  const db = createMemorySqliteAdapter();
  db.execSync(`
    CREATE TABLE transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO transactions (type, amount, category, description, date)
    VALUES ('EXPENSE', 15000, 'makanan', 'Legacy row', '2026-09-01');
  `);

  initSchema(db);
  const rows = getAllTransactionsFromDb(db);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].syncStatus, 'SYNCED');
  db.raw.close();
});

test('syncTransactionsInDb preserves PENDING_CREATE offline rows instead of wiping them', () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  // Offline user creates a transaction while backend is unreachable
  const offlineTx = addTransactionToDb(
    db,
    {
      type: 'EXPENSE',
      amount: 25000,
      category: 'makanan',
      description: 'Nasi goreng offline',
      date: '2026-09-28',
    },
    'PENDING_CREATE'
  );
  assert.equal(offlineTx.syncStatus, 'PENDING_CREATE');

  // Remote sync arrives with server transactions (e.g. id 10)
  syncTransactionsInDb(db, [
    {
      id: 10,
      type: 'INCOME',
      amount: 1000000,
      category: 'gaji',
      description: 'Gaji',
      date: '2026-09-01',
      createdAt: '2026-09-01 08:00:00',
    },
  ]);

  const all = getAllTransactionsFromDb(db);
  assert.equal(all.length, 2);
  assert.equal(all.some((t) => t.description === 'Nasi goreng offline'), true);
  assert.equal(all.some((t) => t.id === 10 && t.category === 'gaji'), true);
  db.raw.close();
});

test('deleteTransactionFromDb queues SYNCED id in pending_deletes, but skips queue for PENDING_CREATE', () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  syncTransactionsInDb(db, [
    {
      id: 42,
      type: 'EXPENSE',
      amount: 50000,
      category: 'belanja',
      description: 'Dari server',
      date: '2026-09-20',
      createdAt: '2026-09-20 10:00:00',
    },
  ]);

  const localOnly = addTransactionToDb(
    db,
    {
      type: 'EXPENSE',
      amount: 10000,
      category: 'makanan',
      description: 'Lokal belum sync',
      date: '2026-09-21',
    },
    'PENDING_CREATE'
  );

  deleteTransactionFromDb(db, 42);
  deleteTransactionFromDb(db, localOnly.id);

  assert.deepEqual(getAllTransactionsFromDb(db), []);
  assert.deepEqual(getPendingDeletesFromDb(db), [42]);
  assert.deepEqual(getPendingCreatesFromDb(db), []);
  db.raw.close();
});

test('deleteTransactionFromDb skips pending_deletes queue when queueIfSynced is false (online delete)', () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  syncTransactionsInDb(db, [
    {
      id: 77,
      type: 'EXPENSE',
      amount: 30000,
      category: 'makanan',
      description: 'Sudah terhapus online',
      date: '2026-09-20',
      createdAt: '2026-09-20 10:00:00',
    },
  ]);

  deleteTransactionFromDb(db, 77, false);

  assert.deepEqual(getAllTransactionsFromDb(db), []);
  assert.deepEqual(getPendingDeletesFromDb(db), []);
  db.raw.close();
});

test('syncOfflineAndFetch promotes pending create to SYNCED before GET so partial GET failure does not lose it', async () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  const pendingCreate = addTransactionToDb(
    db,
    {
      type: 'INCOME',
      amount: 150000,
      category: 'bonus',
      description: 'Harus tetap ada meski GET gagal',
      date: '2026-09-28',
    },
    'PENDING_CREATE'
  );

  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/transactions') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const payload = JSON.parse(body);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 99,
            ...payload,
            createdAt: '2026-09-28 12:00:00',
          })
        );
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/api/transactions') {
      res.writeHead(500);
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const store = {
    getPendingDeletes: () => getPendingDeletesFromDb(db),
    clearPendingDelete: (id) => clearPendingDeleteInDb(db, id),
    getPendingCreates: () => getPendingCreatesFromDb(db),
    promotePendingCreate: (localId, remoteTx) =>
      promotePendingCreateInDb(db, localId, remoteTx),
    syncTransactions: (rows) => syncTransactionsInDb(db, rows),
  };

  try {
    await assert.rejects(() => syncOfflineAndFetch(baseUrl, store), /HTTP error 500/);
    const rows = getAllTransactionsFromDb(db);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, 99);
    assert.equal(rows[0].syncStatus, 'SYNCED');
    assert.notEqual(rows[0].id, pendingCreate.id);
    assert.deepEqual(getPendingCreatesFromDb(db), []);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.raw.close();
  }
});

test('syncOfflineAndFetch pushes pending deletes and creates before fetching remote state', async () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  // Seed one synced item to be deleted offline, and one pending offline creation
  syncTransactionsInDb(db, [
    {
      id: 1,
      type: 'EXPENSE',
      amount: 20000,
      category: 'makanan',
      description: 'Akan dihapus',
      date: '2026-09-10',
      createdAt: '2026-09-10 09:00:00',
    },
  ]);
  deleteTransactionFromDb(db, 1);

  const pendingCreate = addTransactionToDb(
    db,
    {
      type: 'INCOME',
      amount: 300000,
      category: 'bonus',
      description: 'Bonus offline',
      date: '2026-09-28',
    },
    'PENDING_CREATE'
  );

  const serverRows = [
    {
      id: 1,
      type: 'EXPENSE',
      amount: 20000,
      category: 'makanan',
      description: 'Akan dihapus',
      date: '2026-09-10',
      createdAt: '2026-09-10 09:00:00',
    },
  ];
  let nextId = 2;
  const callOrder = [];

  const server = http.createServer((req, res) => {
    if (req.method === 'DELETE' && req.url === '/api/transactions/1') {
      callOrder.push('DELETE /1');
      const idx = serverRows.findIndex((r) => r.id === 1);
      if (idx !== -1) serverRows.splice(idx, 1);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, id: 1 }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/transactions') {
      callOrder.push('POST');
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const payload = JSON.parse(body);
        const created = {
          id: nextId++,
          ...payload,
          createdAt: '2026-09-28 12:00:00',
        };
        serverRows.push(created);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(created));
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/api/transactions') {
      callOrder.push('GET');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([...serverRows].reverse()));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const store = {
    getPendingDeletes: () => getPendingDeletesFromDb(db),
    clearPendingDelete: (id) => clearPendingDeleteInDb(db, id),
    getPendingCreates: () => getPendingCreatesFromDb(db),
    promotePendingCreate: (localId, remoteTx) =>
      promotePendingCreateInDb(db, localId, remoteTx),
    syncTransactions: (rows) => syncTransactionsInDb(db, rows),
  };

  try {
    const synced = await syncOfflineAndFetch(baseUrl, store);
    assert.deepEqual(callOrder, ['DELETE /1', 'POST', 'GET']);
    assert.equal(synced.length, 1);
    assert.equal(synced[0].id, 2);
    assert.equal(synced[0].description, 'Bonus offline');
    assert.deepEqual(getPendingDeletesFromDb(db), []);
    assert.deepEqual(getPendingCreatesFromDb(db), []);
    assert.equal(getAllTransactionsFromDb(db).some((t) => t.id === pendingCreate.id && t.syncStatus === 'PENDING_CREATE'), false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.raw.close();
  }
});

test('isApiClientError distinguishes HTTP 4xx rejections from 5xx/network errors', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/transactions/10') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Saldo bebas tidak mencukupi' }));
      return;
    }
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error' }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await assert.rejects(
      () => deleteTransactionFromApi(baseUrl, 10),
      (err) => isApiClientError(err) === true && /Saldo bebas/.test(err.message)
    );
    await assert.rejects(
      () => deleteTransactionFromApi(baseUrl, 20),
      (err) => isApiClientError(err) === false
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('syncOfflineAndFetch clears HTTP 4xx-rejected pending_deletes instead of wedging sync forever', async () => {
  const db = createMemorySqliteAdapter();
  initSchema(db);

  const serverRow = {
    id: 7,
    type: 'GOAL_RELEASE',
    amount: 500000,
    category: 'Tabungan',
    description: 'Tarik',
    date: '2026-09-10',
    createdAt: '2026-09-10 09:00:00',
  };
  syncTransactionsInDb(db, [serverRow]);
  deleteTransactionFromDb(db, 7);

  const server = http.createServer((req, res) => {
    if (req.method === 'DELETE' && req.url === '/api/transactions/7') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Tidak bisa dibatalkan' }));
      return;
    }
    if (req.method === 'GET' && req.url === '/api/transactions') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([serverRow]));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const store = {
    getPendingDeletes: () => getPendingDeletesFromDb(db),
    clearPendingDelete: (id) => clearPendingDeleteInDb(db, id),
    getPendingCreates: () => getPendingCreatesFromDb(db),
    promotePendingCreate: (localId, remoteTx) =>
      promotePendingCreateInDb(db, localId, remoteTx),
    syncTransactions: (rows) => syncTransactionsInDb(db, rows),
  };

  try {
    const synced = await syncOfflineAndFetch(baseUrl, store);
    assert.deepEqual(getPendingDeletesFromDb(db), []);
    assert.equal(synced.length, 1);
    assert.equal(synced[0].id, 7);
    assert.equal(getAllTransactionsFromDb(db).length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.raw.close();
  }
});
