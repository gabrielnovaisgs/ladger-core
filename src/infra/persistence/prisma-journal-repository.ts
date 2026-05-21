import type { PrismaClient } from "@prisma-generated/client";
import type { JournalRepository } from "@domain/repository/journal-repository";
import { Journal, JournalId } from "@domain/model/journal";
import { JournalEventType } from "@domain/events/journal-events";

const DEFAULT_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export class PrismaJournalRepository implements JournalRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly idempotencyTtlMs: number = DEFAULT_IDEMPOTENCY_TTL_MS
  ) {}

  async save(journal: Journal): Promise<void> {
    const events = journal.getUncommittedEvents();
    if (events.length === 0) return;

    const isNewJournal = events.some((e) => e.eventName === JournalEventType.JournalCreated);

    await this.prisma.$transaction(async (tx) => {
      if (isNewJournal) {
        const existing = await tx.idempotencyKeys.findUnique({
          where: { key: journal.idempotencyKey },
        });
        if (existing !== null) return; // no-op: idempotent duplicate
      }

      await tx.journalEvents.createMany({
        data: events.map((event) => ({
          journalId: journal.id.value,
          eventType: event.eventName,
          payload: event.toPayload(),
          metadata: {},
          occurredAt: event.occurredAt,
        })),
      });

      if (isNewJournal) {
        await tx.idempotencyKeys.create({
          data: {
            key: journal.idempotencyKey,
            journalId: journal.id.value,
            expiresAt: new Date(Date.now() + this.idempotencyTtlMs),
          },
        });
      }
    });

    journal.clearUncommittedEvents();
  }

  async findById(id: JournalId): Promise<Journal | null> {
    const rows = await this.prisma.journalEvents.findMany({
      where: { journalId: id.value },
      orderBy: { sequence: "asc" },
    });

    if (rows.length === 0) return null;

    return Journal.reconstruct(
      rows.map((r) => ({
        journalId: r.journalId,
        eventType: r.eventType,
        payload: r.payload as Record<string, unknown>,
        occurredAt: r.occurredAt,
      }))
    );
  }

  async findByIdempotencyKey(key: string): Promise<Journal | null> {
    const row = await this.prisma.idempotencyKeys.findUnique({ where: { key } });
    if (row === null) return null;
    return this.findById(JournalId.fromString(row.journalId));
  }
}
