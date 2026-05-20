import { beforeEach, it, describe, expect } from "vitest";
import { dbClean } from "@/infra/persistence/__tests__/db-commands";
import { makeJournal } from "@/domain/__tests__/factories/journal.factory";
import { PrismaJournalRepository } from "../prisma-journal-repository";
import { prisma } from "../prisma";



beforeEach(async () => {
  await dbClean();
});

describe('JournalRepository', () => {
    it("should be able to save a journal", async () => {
        const journal = makeJournal();
        const journalRepo = new PrismaJournalRepository(prisma)
        await journalRepo.save(journal)
        
        const savedJournal = await prisma.journalEvents.findUnique({
            where: { journalId: journal.id.value },
        })

        expect(savedJournal).not.toBeNull()
        expect(savedJournal!.journalId).toEqual(journal.id.value)
        expect(savedJournal!.eventType).toEqual("JournalCreated")

    });

})