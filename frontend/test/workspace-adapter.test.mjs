import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkspaceData,
  computeCategoryBreakdown,
  parseSavedGlassJson,
} from '../src/lib/workspace-adapter.ts';

test('buildWorkspaceData computes balance, signed amounts, year-inclusive dates, and Week/Month/Year cash flow', () => {
  const now = new Date('2026-09-20T10:00:00');
  const items = [
    {
      id: 1,
      type: 'INCOME',
      amount: 10000000,
      category: 'Gaji',
      description: 'Gaji September',
      date: new Date('2026-09-18T00:00:00'),
      createdAt: new Date('2026-09-18T08:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 2,
      type: 'EXPENSE',
      amount: 250000,
      category: 'Makanan',
      description: 'Makan siang',
      date: new Date('2026-09-20T00:00:00'),
      createdAt: new Date('2026-09-20T09:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 3,
      type: 'INCOME',
      amount: 5000000,
      category: 'Freelance',
      description: null,
      date: new Date('2026-08-15T00:00:00'),
      createdAt: new Date('2026-08-15T12:00:00'),
      goalId: null,
      goalName: null,
    },
  ];

  const data = buildWorkspaceData(items, [], now);

  assert.equal(data.totalCash, 14750000);
  assert.equal(data.totalAllocated, 0);
  assert.equal(data.balance, 14750000);
  assert.equal(data.transactions.length, 3);
  assert.deepEqual(data.transactions[0], {
    id: '1',
    name: 'Gaji September',
    category: 'Gaji',
    date: '18 Sep 2026',
    amount: 10000000,
    status: 'Completed',
    kind: 'INCOME',
  });
  assert.deepEqual(data.transactions[1], {
    id: '2',
    name: 'Makan siang',
    category: 'Makanan',
    date: 'Hari Ini',
    amount: -250000,
    status: 'Completed',
    kind: 'EXPENSE',
  });
  assert.equal(data.transactions[2].name, 'Freelance');

  const week = data.cashFlowPeriods.find((p) => p.id === 'week');
  const month = data.cashFlowPeriods.find((p) => p.id === 'month');
  const year = data.cashFlowPeriods.find((p) => p.id === 'year');

  assert.equal(week.points.length, 7);
  assert.equal(week.points.reduce((s, p) => s + p.income, 0), 10000000);
  assert.equal(week.points.reduce((s, p) => s + p.expenses, 0), 250000);

  assert.equal(month.points.reduce((s, p) => s + p.income, 0), 10000000);
  assert.equal(month.points.reduce((s, p) => s + p.expenses, 0), 250000);

  assert.equal(year.points.length, 12);
  assert.equal(year.points.reduce((s, p) => s + p.income, 0), 15000000);
  assert.equal(year.points.reduce((s, p) => s + p.expenses, 0), 250000);
});

test('buildWorkspaceData locks goal funds from available balance without inflating expenses or dropping balanceChange', () => {
  const now = new Date('2026-09-20T10:00:00');
  const items = [
    {
      id: 1,
      type: 'INCOME',
      amount: 100000000,
      category: 'Gaji',
      description: 'Gaji Agustus',
      date: new Date('2026-08-10T00:00:00'),
      createdAt: new Date('2026-08-10T08:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 2,
      type: 'INCOME',
      amount: 75000000,
      category: 'Bonus',
      description: 'Bonus September',
      date: new Date('2026-09-15T00:00:00'),
      createdAt: new Date('2026-09-15T08:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 3,
      type: 'GOAL_ALLOCATE',
      amount: 10000000,
      category: 'Tabungan',
      description: 'Sisihkan ke Dana Pendidikan Anak',
      date: new Date('2026-09-19T00:00:00'),
      createdAt: new Date('2026-09-19T09:00:00'),
      goalId: 1,
      goalName: 'Dana Pendidikan Anak',
    },
    {
      id: 4,
      type: 'GOAL_SPEND',
      amount: 2000000,
      category: 'Pendidikan',
      description: 'Pakai Dana Pendidikan Anak · Buku sekolah',
      date: new Date('2026-09-20T00:00:00'),
      createdAt: new Date('2026-09-20T10:00:00'),
      goalId: 1,
      goalName: 'Dana Pendidikan Anak',
    },
  ];
  const goals = [
    {
      id: 1,
      name: 'Dana Pendidikan Anak',
      saved: 8000000,
      target: 20000000,
      color: '#326b54',
    },
  ];

  const data = buildWorkspaceData(items, goals, now);

  // Total Kas = 100jt + 75jt - 2jt (GOAL_SPEND) = 173jt
  // Teralokasi = 8jt
  // Available Balance (Saldo Bebas) = 165jt
  assert.equal(data.totalCash, 173000000);
  assert.equal(data.totalAllocated, 8000000);
  assert.equal(data.balance, 165000000);

  // Cash flow month excludes GOAL_ALLOCATE (10jt) and includes GOAL_SPEND (2jt)
  const month = data.cashFlowPeriods.find((p) => p.id === 'month');
  assert.equal(month.points.reduce((s, p) => s + p.income, 0), 75000000);
  assert.equal(month.points.reduce((s, p) => s + p.expenses, 0), 2000000);

  // balanceChange compares real net cash flow: Sep (75jt - 2jt = 73jt) vs Aug (100jt) => -27%
  assert.deepEqual(data.balanceChange, {
    percent: -27,
    label: 'dibanding bulan lalu',
  });

  // Activity captions & statuses
  const allocTx = data.transactions.find((t) => t.id === '3');
  assert.equal(allocTx.kind, 'GOAL_ALLOCATE');
  assert.equal(allocTx.status, 'Terkunci');
  assert.equal(allocTx.amount, -10000000);

  const spendTx = data.transactions.find((t) => t.id === '4');
  assert.equal(spendTx.kind, 'GOAL_SPEND');
  assert.equal(spendTx.status, 'Pakai Tabungan');
  assert.equal(spendTx.amount, -2000000);
});

test('computeCategoryBreakdown filters expenses by selected period and excludes internal goal transfers', () => {
  const now = new Date('2026-09-20T10:00:00');
  const items = [
    {
      id: 1,
      type: 'EXPENSE',
      amount: 100000,
      category: 'Makanan',
      description: 'Bulan lalu',
      date: new Date('2026-08-10T00:00:00'),
      createdAt: new Date('2026-08-10T08:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 2,
      type: 'EXPENSE',
      amount: 50000,
      category: 'Transportasi',
      description: 'Minggu ini',
      date: new Date('2026-09-19T00:00:00'),
      createdAt: new Date('2026-09-19T08:00:00'),
      goalId: null,
      goalName: null,
    },
    {
      id: 3,
      type: 'GOAL_ALLOCATE',
      amount: 5000000,
      category: 'Tabungan',
      description: 'Sisihkan',
      date: new Date('2026-09-19T00:00:00'),
      createdAt: new Date('2026-09-19T08:00:00'),
      goalId: 1,
      goalName: 'Darurat',
    },
    {
      id: 4,
      type: 'GOAL_SPEND',
      amount: 300000,
      category: 'Kesehatan',
      description: 'Klinik',
      date: new Date('2026-09-05T00:00:00'),
      createdAt: new Date('2026-09-05T08:00:00'),
      goalId: 1,
      goalName: 'Darurat',
    },
  ];

  assert.deepEqual(computeCategoryBreakdown(items, 'week', now), [
    { category: 'Transportasi', amount: 50000 },
  ]);
  assert.deepEqual(computeCategoryBreakdown(items, 'month', now), [
    { category: 'Kesehatan', amount: 300000 },
    { category: 'Transportasi', amount: 50000 },
  ]);
  assert.deepEqual(computeCategoryBreakdown(items, 'year', now), [
    { category: 'Kesehatan', amount: 300000 },
    { category: 'Makanan', amount: 100000 },
    { category: 'Transportasi', amount: 50000 },
  ]);
});

test('buildWorkspaceData handles empty transaction list cleanly', () => {
  const data = buildWorkspaceData([], [], new Date('2026-09-20T10:00:00'));
  assert.equal(data.totalCash, 0);
  assert.equal(data.totalAllocated, 0);
  assert.equal(data.balance, 0);
  assert.equal(data.balanceChange, undefined);
  assert.deepEqual(data.transactions, []);
  assert.equal(data.cashFlowPeriods.length, 3);
});

test('parseSavedGlassJson safely falls back when storage contains null, primitive, array, or malformed JSON', () => {
  const fallback = { blur: 20, opacity: 0.4, saturation: 1.5, tint: '#ffffff', edge: 0.55 };
  assert.deepEqual(parseSavedGlassJson('null', fallback), fallback);
  assert.deepEqual(parseSavedGlassJson('123', fallback), fallback);
  assert.deepEqual(parseSavedGlassJson('["bad"]', fallback), fallback);
  assert.deepEqual(parseSavedGlassJson('{broken', fallback), fallback);
  assert.deepEqual(parseSavedGlassJson('{"blur":32,"tint":"#000000"}', fallback), {
    blur: 32,
    tint: '#000000',
  });
});
