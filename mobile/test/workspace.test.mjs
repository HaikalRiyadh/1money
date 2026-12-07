import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMobileWorkspaceData } from '../src/utils/workspace.ts';

test('buildMobileWorkspaceData computes Saldo Bebas, Total Kas, captions, and periods accurately', () => {
  const now = new Date('2026-09-20T10:00:00');
  const transactions = [
    {
      id: 1,
      type: 'INCOME',
      amount: 175000000,
      category: 'gaji',
      description: 'Gaji utama',
      date: '2026-09-10',
      createdAt: '2026-09-10 08:00:00',
    },
    {
      id: 2,
      type: 'GOAL_ALLOCATE',
      amount: 10000000,
      category: 'tabungan',
      description: 'Sisihkan ke Dana Pendidikan Anak',
      date: '2026-09-19',
      createdAt: '2026-09-19 08:00:00',
      goalId: 1,
      goalName: 'Dana Pendidikan Anak',
    },
    {
      id: 3,
      type: 'EXPENSE',
      amount: 500000,
      category: 'makanan',
      description: 'Makan keluarga',
      date: '2026-09-20',
      createdAt: '2026-09-20 10:00:00',
    },
  ];
  const goals = [
    {
      id: 1,
      name: 'Dana Pendidikan Anak',
      saved: 10000000,
      target: 20000000,
      color: '#326b54',
    },
  ];

  const data = buildMobileWorkspaceData(transactions, goals, now);

  assert.equal(data.totalCash, 174500000);
  assert.equal(data.totalAllocated, 10000000);
  assert.equal(data.balance, 164500000);

  const month = data.cashFlowPeriods.find((p) => p.id === 'month');
  assert.equal(month.points.reduce((s, p) => s + p.income, 0), 175000000);
  assert.equal(month.points.reduce((s, p) => s + p.expenses, 0), 500000);
  assert.deepEqual(month.categories, [{ category: 'makanan', amount: 500000 }]);

  const allocItem = data.transactions.find((t) => t.id === 2);
  assert.equal(allocItem.status, 'Terkunci');
  assert.equal(allocItem.signedAmount, -10000000);
});
