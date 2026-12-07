export type PrismaClientLike = {
  savingsGoal?: unknown;
};

export function resolvePrismaClient<T extends PrismaClientLike>(
  cache: { prisma?: T },
  createClient: () => T
): T {
  if (cache.prisma && "savingsGoal" in cache.prisma && cache.prisma.savingsGoal) {
    return cache.prisma;
  }
  const client = createClient();
  cache.prisma = client;
  return client;
}
