const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { initDB, closeDb } = require('../src/database');
const { createApp } = require('../src/index');

function startTestServer() {
  initDB(':memory:');
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((res) => {
            server.close(() => {
              closeDb();
              res();
            });
          }),
      });
    });
  });
}

test('GET /api/health returns ok status', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(typeof body.serverTime === 'string');
  } finally {
    await srv.close();
  }
});

test('POST /api/transactions rejects impossible calendar dates like 2026-02-31', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'EXPENSE',
        amount: 15000,
        category: 'makanan',
        description: 'Tanggal tidak valid',
        date: '2026-02-31',
      }),
    });
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
  }
});

test('GET /api/transactions rejects invalid month query such as SQL wildcard', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/transactions?month=%25`);
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
  }
});

test('GET / escapes HTML in transaction category and description to prevent XSS', async () => {
  const srv = await startTestServer();
  try {
    const createRes = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'EXPENSE',
        amount: 25000,
        category: '<img src=x onerror=alert(1)>',
        description: '<script>alert("xss")</script>',
        date: '2026-09-28',
      }),
    });
    assert.equal(createRes.status, 201);

    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();

    assert.equal(html.includes('<script>alert("xss")</script>'), false);
    assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
    assert.equal(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'), true);
    assert.equal(html.includes('&lt;img src=x onerror=alert(1)&gt;'), true);
  } finally {
    await srv.close();
  }
});

test('POST, GET, summary, and DELETE /api/transactions full flow', async () => {
  const srv = await startTestServer();
  try {
    const r1 = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'INCOME',
        amount: 500000,
        category: 'gaji',
        description: 'Bonus',
        date: '2026-09-10',
      }),
    });
    assert.equal(r1.status, 201);
    const tx1 = await r1.json();

    const r2 = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'EXPENSE',
        amount: 120000,
        category: 'makanan',
        description: 'Makan malam',
        date: '2026-09-11',
      }),
    });
    assert.equal(r2.status, 201);

    const listRes = await fetch(`${srv.baseUrl}/api/transactions?month=2026-09`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.length, 2);

    const sumRes = await fetch(`${srv.baseUrl}/api/transactions/summary?month=2026-09`);
    assert.equal(sumRes.status, 200);
    const sum = await sumRes.json();
    assert.deepEqual(sum, {
      month: '2026-09',
      income: 500000,
      expense: 120000,
      balance: 380000,
    });

    const delRes = await fetch(`${srv.baseUrl}/api/transactions/${tx1.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    const delMissing = await fetch(`${srv.baseUrl}/api/transactions/${tx1.id}`, {
      method: 'DELETE',
    });
    assert.equal(delMissing.status, 404);
  } finally {
    await srv.close();
  }
});

test('initDB migrates legacy transactions table to support goal types and goalId', () => {
  const BetterSqlite3 = require('better-sqlite3');
  const os = require('node:os');
  const path = require('node:path');
  const fs = require('node:fs');
  const tmpFile = path.join(os.tmpdir(), `1money-legacy-${Date.now()}.db`);

  const legacy = new BetterSqlite3(tmpFile);
  legacy.exec(`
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
    VALUES ('INCOME', 175000000, 'gaji', 'Saldo awal', '2026-09-01');
  `);
  legacy.close();

  const db = initDB(tmpFile);
  try {
    const goalRes = db
      .prepare('INSERT INTO savings_goals (name, saved, target) VALUES (?, ?, ?)')
      .run('Dana Darurat', 10000000, 50000000);
    db.prepare(
      `INSERT INTO transactions (type, amount, category, description, date, goalId)
       VALUES ('GOAL_ALLOCATE', 10000000, 'Tabungan', 'Alokasi awal', '2026-09-02', ?)`
    ).run(goalRes.lastInsertRowid);

    const rows = db.prepare('SELECT * FROM transactions ORDER BY id ASC').all();
    assert.equal(rows.length, 2);
    assert.equal(rows[1].type, 'GOAL_ALLOCATE');
    assert.equal(rows[1].goalId, Number(goalRes.lastInsertRowid));
  } finally {
    closeDb();
    fs.rmSync(tmpFile, { force: true });
  }
});

test('Goals API enforces Saldo Bebas, updates ledger atomically, and reverses on delete', async () => {
  const srv = await startTestServer();
  try {
    // Seed Rp 175.000.000 income
    const incRes = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'INCOME',
        amount: 175000000,
        category: 'gaji',
        description: 'Gaji',
        date: '2026-09-01',
      }),
    });
    assert.equal(incRes.status, 201);

    // Create goal with Rp 10.000.000 initialSaved
    const goalRes = await fetch(`${srv.baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dana Pendidikan Anak',
        target: 20000000,
        initialSaved: 10000000,
      }),
    });
    assert.equal(goalRes.status, 201);
    const goal = await goalRes.json();
    assert.equal(goal.saved, 10000000);

    // Cannot allocate more than remaining Saldo Bebas (165.000.000)
    const overAlloc = await fetch(`${srv.baseUrl}/api/goals/${goal.id}/mutate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'ALLOCATE',
        amount: 170000000,
        date: '2026-09-02',
      }),
    });
    assert.equal(overAlloc.status, 400);

    // Spend Rp 2.000.000 from goal
    const spendRes = await fetch(`${srv.baseUrl}/api/goals/${goal.id}/mutate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'SPEND',
        amount: 2000000,
        category: 'pendidikan',
        description: 'Beli buku',
        date: '2026-09-03',
      }),
    });
    assert.equal(spendRes.status, 201);

    // Monthly summary counts only INCOME (175jt) and real EXPENSE+GOAL_SPEND (2jt), not GOAL_ALLOCATE (10jt)
    const sumRes = await fetch(`${srv.baseUrl}/api/transactions/summary?month=2026-09`);
    const summary = await sumRes.json();
    assert.deepEqual(summary, {
      month: '2026-09',
      income: 175000000,
      expense: 2000000,
      balance: 173000000,
    });

    // Deleting the GOAL_SPEND transaction restores goal.saved back to 10.000.000
    const listRes = await fetch(`${srv.baseUrl}/api/transactions`);
    const txList = await listRes.json();
    const spendTx = txList.find((t) => t.type === 'GOAL_SPEND');
    assert.ok(spendTx);

    const delSpend = await fetch(`${srv.baseUrl}/api/transactions/${spendTx.id}`, {
      method: 'DELETE',
    });
    assert.equal(delSpend.status, 200);

    const goalsAfter = await (await fetch(`${srv.baseUrl}/api/goals`)).json();
    assert.equal(goalsAfter[0].saved, 10000000);

    // Deleting goal releases locked 10.000.000 back to Saldo Bebas via GOAL_RELEASE
    const delGoal = await fetch(`${srv.baseUrl}/api/goals/${goal.id}`, {
      method: 'DELETE',
    });
    assert.equal(delGoal.status, 200);

    const txFinal = await (await fetch(`${srv.baseUrl}/api/transactions`)).json();
    assert.equal(txFinal.some((t) => t.type === 'GOAL_RELEASE' && t.amount === 10000000), true);
  } finally {
    await srv.close();
  }
});

test('POST /api/goals/:id/mutate rejects empty string or null date instead of falling back to today', async () => {
  const srv = await startTestServer();
  try {
    await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'INCOME',
        amount: 1000000,
        category: 'gaji',
        date: '2026-09-01',
      }),
    });
    const goal = await (
      await fetch(`${srv.baseUrl}/api/goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Darurat', target: 500000 }),
      })
    ).json();

    const emptyDateRes = await fetch(`${srv.baseUrl}/api/goals/${goal.id}/mutate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'ALLOCATE', amount: 100000, date: '' }),
    });
    assert.equal(emptyDateRes.status, 400);

    const nullDateRes = await fetch(`${srv.baseUrl}/api/goals/${goal.id}/mutate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'ALLOCATE', amount: 100000, date: null }),
    });
    assert.equal(nullDateRes.status, 400);
  } finally {
    await srv.close();
  }
});

test('API returns JSON 400 for malformed JSON and JSON 404 for unknown /api routes', async () => {
  const srv = await startTestServer();
  try {
    const badJsonRes = await fetch(`${srv.baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json',
    });
    assert.equal(badJsonRes.status, 400);
    assert.match(badJsonRes.headers.get('content-type') || '', /application\/json/i);
    const badJsonBody = await badJsonRes.json();
    assert.equal(typeof badJsonBody.error, 'string');

    const notFoundRes = await fetch(`${srv.baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
    assert.match(notFoundRes.headers.get('content-type') || '', /application\/json/i);
    const notFoundBody = await notFoundRes.json();
    assert.equal(typeof notFoundBody.error, 'string');
  } finally {
    await srv.close();
  }
});
