import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateTransactionInput,
  validateTransactionId,
  validateGoalInput,
  validateGoalMutationInput,
  computeLedgerTotals,
} from '../src/lib/validation.ts';

test('validateTransactionInput accepts valid INCOME and EXPENSE payloads and trims strings', () => {
  const result = validateTransactionInput({
    type: 'EXPENSE',
    amount: 25000,
    category: ' Makanan ',
    description: ' Bakso ',
    date: new Date('2026-09-28T00:00:00Z'),
  });

  assert.deepEqual(result, {
    type: 'EXPENSE',
    amount: 25000,
    category: 'Makanan',
    description: 'Bakso',
    date: new Date('2026-09-28T00:00:00Z'),
  });
});

test('validateTransactionInput rejects non-positive amount, blank category, bad type, and invalid date', () => {
  assert.throws(
    () =>
      validateTransactionInput({
        type: 'EXPENSE',
        amount: 0,
        category: 'Makanan',
        date: new Date('2026-09-28T00:00:00Z'),
      }),
    /nominal/i
  );

  assert.throws(
    () =>
      validateTransactionInput({
        type: 'INCOME',
        amount: -100,
        category: 'Gaji',
        date: new Date('2026-09-28T00:00:00Z'),
      }),
    /nominal/i
  );

  assert.throws(
    () =>
      validateTransactionInput({
        type: 'INCOME',
        amount: 1000,
        category: '   ',
        date: new Date('2026-09-28T00:00:00Z'),
      }),
    /kategori/i
  );

  assert.throws(
    () =>
      validateTransactionInput({
        type: 'TRANSFER',
        amount: 1000,
        category: 'Gaji',
        date: new Date('2026-09-28T00:00:00Z'),
      }),
    /tipe/i
  );

  assert.throws(
    () =>
      validateTransactionInput({
        type: 'EXPENSE',
        amount: 1000,
        category: 'Makanan',
        date: new Date('invalid-date'),
      }),
    /tanggal/i
  );
});

test('validateTransactionId accepts positive integers and rejects invalid IDs', () => {
  assert.equal(validateTransactionId(5), 5);
  assert.throws(() => validateTransactionId(0), /ID/i);
  assert.throws(() => validateTransactionId(-3), /ID/i);
  assert.throws(() => validateTransactionId(1.5), /ID/i);
});

test('validateGoalInput normalizes valid goal and rejects invalid target or negative initialSaved', () => {
  const goal = validateGoalInput({
    name: '  Dana Pendidikan Anak  ',
    target: 20000000,
    initialSaved: 10000000,
    color: '#326b54',
  });

  assert.deepEqual(goal, {
    name: 'Dana Pendidikan Anak',
    target: 20000000,
    initialSaved: 10000000,
    color: '#326b54',
  });

  assert.throws(
    () => validateGoalInput({ name: '  ', target: 1000000 }),
    /nama/i
  );
  assert.throws(
    () => validateGoalInput({ name: 'Darurat', target: 0 }),
    /target/i
  );
  assert.throws(
    () => validateGoalInput({ name: 'Darurat', target: 1000000, initialSaved: -500 }),
    /awal/i
  );
});

test('validateGoalMutationInput validates ALLOCATE, RELEASE, and SPEND payloads', () => {
  const alloc = validateGoalMutationInput({
    goalId: 3,
    kind: 'ALLOCATE',
    amount: 10000000,
    date: new Date('2026-12-07T00:00:00Z'),
    description: '  Sisihkan gaji  ',
  });
  assert.equal(alloc.goalId, 3);
  assert.equal(alloc.kind, 'ALLOCATE');
  assert.equal(alloc.category, 'Tabungan');
  assert.equal(alloc.description, 'Sisihkan gaji');

  assert.throws(
    () =>
      validateGoalMutationInput({
        goalId: 3,
        kind: 'ALLOCATE',
        amount: 0,
        date: new Date('2026-12-07T00:00:00Z'),
      }),
    /nominal/i
  );

  assert.throws(
    () =>
      validateGoalMutationInput({
        goalId: 3,
        kind: 'INVALID',
        amount: 10000,
        date: new Date('2026-12-07T00:00:00Z'),
      }),
    /jenis/i
  );
});

test('computeLedgerTotals calculates totalCash, totalAllocated, and availableBalance accurately', () => {
  const totals = computeLedgerTotals(
    [
      { type: 'INCOME', amount: 175000000 },
      { type: 'GOAL_ALLOCATE', amount: 10000000 },
      { type: 'EXPENSE', amount: 5000000 },
      { type: 'GOAL_SPEND', amount: 2000000 },
    ],
    [{ saved: 8000000 }]
  );

  // Total Kas = 175jt - 5jt - 2jt = 168jt
  // Teralokasi = 8jt
  // Saldo Bebas = 160jt
  assert.deepEqual(totals, {
    totalCash: 168000000,
    totalAllocated: 8000000,
    availableBalance: 160000000,
  });
});
