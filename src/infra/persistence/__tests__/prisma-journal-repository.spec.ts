import { beforeEach, it, describe, expect } from "vitest";
import { dbClean } from "@/infra/persistence/__tests__/db-commands";
import { makeJournal } from "@/domain/__tests__/factories/journal.factory";
import { PrismaJournalRepository } from "../prisma-journal-repository";
import { prisma } from "../prisma";
import { JournalEventType } from "@/domain/events/journal-events";
import { JournalId } from "@/domain/model/journal";

beforeEach(async () => {
  await dbClean();
});

describe("JournalRepository", () => {
  it("should be able to save a journal", async () => {
    const journal = makeJournal();
    const repo = new PrismaJournalRepository(prisma);
    await repo.save(journal);

    const saved = await prisma.journalEvents.findFirst({
      where: { journalId: journal.id.value },
    });

    expect(saved).not.toBeNull();
    expect(saved!.journalId).toEqual(journal.id.value);
    expect(saved!.eventType).toEqual(JournalEventType.JournalCreated);
    expect(saved!.payload).toMatchObject({
      description: journal.description,
      idempotencyKey: journal.idempotencyKey,
      lines: journal.lines.map((line, i) => ({
        accountId: line.accountId.value,
        direction: line.direction as "DEBIT" | "CREDIT",
        amount: line.amount.getAmount(),
        currency: line.amount.getCurrency(),
        index: line.position ?? i,
      })),
    });
  });

  it("should be a no-op when saving a journal with an existing idempotency key", async () => {
    const journal = makeJournal();
    await prisma.idempotencyKeys.create({
      data: {
        key: journal.idempotencyKey,
        journalId: journal.id.value,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const repo = new PrismaJournalRepository(prisma);
    await expect(repo.save(journal)).resolves.toBeUndefined();

    const eventCount = await prisma.journalEvents.count({
      where: { journalId: journal.id.value },
    });
    expect(eventCount).toBe(0);
  });

  it("should be able to find a journal by id", async () => {
    const journal = makeJournal();
    await prisma.journalEvents.create({
      data: {
        journalId: journal.id.value,
        eventType: JournalEventType.JournalCreated,
        payload: {
          journalId: journal.id.value,
          description: journal.description,
          idempotencyKey: journal.idempotencyKey,
          occurredAt: new Date().toISOString(),
          lines: journal.lines.map((line, i) => ({
            accountId: line.accountId.value,
            direction: line.direction as "DEBIT" | "CREDIT",
            amount: line.amount.getAmount(),
            currency: line.amount.getCurrency(),
            index: line.position ?? i,
          })),
        },
        metadata: {},
        occurredAt: new Date(),
      },
    });

    const repo = new PrismaJournalRepository(prisma);
    const found = await repo.findById(journal.id);

    expect(found).not.toBeNull();
    expect(found!.id.value).toEqual(journal.id.value);
    expect(found!.description).toEqual(journal.description);
    expect(found!.idempotencyKey).toEqual(journal.idempotencyKey);
    expect(found!.lines).toStrictEqual(journal.lines);
  });

  it("should be able to find a journal by idempotency key", async () => {
    const journal = makeJournal();
    const repo = new PrismaJournalRepository(prisma);
    await repo.save(journal);

    const found = await repo.findByIdempotencyKey(journal.idempotencyKey);

    expect(found).not.toBeNull();
    expect(found!.id.value).toEqual(journal.id.value);
    expect(found!.description).toEqual(journal.description);
    expect(found!.idempotencyKey).toEqual(journal.idempotencyKey);
    expect(found!.lines).toStrictEqual(journal.lines);
  });

  it("should return null when journal is not found by id", async () => {
    const repo = new PrismaJournalRepository(prisma);

    const found = await repo.findById(JournalId.generate());

    expect(found).toBeNull();
  });

  it("should return null when journal is not found by idempotency key", async () => {
    const repo = new PrismaJournalRepository(prisma);

    const found = await repo.findByIdempotencyKey("non-existing-key");

    expect(found).toBeNull();
  });
});
