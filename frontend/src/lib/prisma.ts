import { PrismaClient } from "@prisma/client";
import { resolvePrismaClient } from "@/lib/prisma-singleton";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = resolvePrismaClient(
  globalForPrisma,
  () => new PrismaClient()
);
