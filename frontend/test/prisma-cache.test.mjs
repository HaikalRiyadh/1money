import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePrismaClient } from '../src/lib/prisma-singleton.ts';

test('resolvePrismaClient replaces stale cached client missing savingsGoal delegate', () => {
  const staleClient = { transaction: {} };
  const freshClient = { transaction: {}, savingsGoal: {} };
  const cache = { prisma: staleClient };
  let created = 0;

  const resolved = resolvePrismaClient(cache, () => {
    created++;
    return freshClient;
  });

  assert.equal(resolved, freshClient);
  assert.equal(cache.prisma, freshClient);
  assert.equal(created, 1);
});

test('resolvePrismaClient reuses cached client when savingsGoal delegate exists', () => {
  const validClient = { transaction: {}, savingsGoal: {} };
  const cache = { prisma: validClient };
  let created = 0;

  const resolved = resolvePrismaClient(cache, () => {
    created++;
    return { transaction: {}, savingsGoal: {} };
  });

  assert.equal(resolved, validClient);
  assert.equal(created, 0);
});
