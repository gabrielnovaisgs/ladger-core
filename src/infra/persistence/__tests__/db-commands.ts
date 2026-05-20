import { prisma } from "../prisma";

export async function dbClean() {
    
  await prisma.$transaction(async (tx) => {
    await tx.balances.deleteMany();
    await tx.accounts.deleteMany();
    await tx.entries.deleteMany();
    await tx.idempotencyKeys.deleteMany();
    await tx.journalEvents.deleteMany();
    await tx.journals.deleteMany();
  })
}