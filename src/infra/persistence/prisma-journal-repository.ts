import type { PrismaClient } from "@prisma-generated/client";
import type { JournalRepository } from "@domain/repository/journal-repository";
import { Journal, JournalId } from "@domain/model/journal";
import { Entry, EntryDirection } from "@domain/model/entry";
import { AccountId } from "@domain/model/account";
import { Money, Currency } from "@domain/model/money";
import {
  JournalCreatedEvent,
} from "@domain/events/journal-events";
import type { IDomainEvent } from "@domain/events/idomain-event";

const DEFAULT_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export class PrismaJournalRepository implements JournalRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly idempotencyTtlMs: number = DEFAULT_IDEMPOTENCY_TTL_MS
  ) {}

  async save(journal: Journal): Promise<void> {
    const expiresAt = new Date(Date.now() + this.idempotencyTtlMs);

    await this.prisma.$transaction(async (tx) => {
      // Idempotency check: if the key already exists, skip persisting.
      const existing = await tx.idempotencyKeys.findUnique({
        where: { key: journal.idempotencyKey },
      });

      if (existing !== null) {
        return;
      }

      // Build the JournalCreated event payload from the journal state.
      const event: IDomainEvent = new JournalCreatedEvent(
        journal.id.value,
        journal.lines.map((line, i) => ({
          accountId: line.accountId.value,
          direction: line.direction as "DEBIT" | "CREDIT",
          amount: line.amount.getAmount(),
          currency: line.amount.getCurrency(),
          index: line.position ?? i,
        })),
        journal.description,
        journal.idempotencyKey,
        journal.metadata
      );

      // Append event to the event store (write side only, as per ADR-002).
      await tx.journalEvents.create({
        data: {
          journalId: journal.id.value,
          eventType: event.eventName,
          payload: event.toPayload(),
          metadata: {},
          occurredAt: event.occurredAt,
        },
      });

      // Register the idempotency key.
      await tx.idempotencyKeys.create({
        data: {
          key: journal.idempotencyKey,
          journalId: journal.id.value,
          expiresAt,
        },
      });
    });
  }

  async findById(id: JournalId): Promise<Journal | null> {
    const rows = await this.prisma.journalEvents.findMany({
      where: { journalId: id.value },
      orderBy: { sequence: "asc" },
    });

    if (rows.length === 0) return null;

    return this.rehydrate(rows.map((r) => r.payload as unknown as IDomainEvent));
  }

  async findByIdempotencyKey(key: string): Promise<Journal | null> {
    const idempotencyRow = await this.prisma.idempotencyKeys.findUnique({
      where: { key },
    });

    if (idempotencyRow === null) return null;

    return this.findById(JournalId.fromString(idempotencyRow.journalId));
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Reconstruct a Journal aggregate by replaying its domain events in order.
   * Only JournalCreated is required for now (write-side concern per ADR-002).
   */
  private rehydrate(events: IDomainEvent[]): Journal | null {
    let journal: Journal | null = null;

    for (const event of events) {
      if (event.eventName === "JournalCreated") {
        const e = event as unknown as JournalCreatedEvent;

        const lines = e.lines.map((l) =>
          Entry.create(
            AccountId.fromString(l.accountId),
            l.direction === "DEBIT" ? EntryDirection.DEBIT : EntryDirection.CREDIT,
            Money.of(l.amount, l.currency as Currency),
            l.index
          )
        );

        journal = Journal.create(
          JournalId.fromString(e.journalId),
          lines,
          e.description,
          e.idempotencyKey,
          e.metadata
        );
      } else if (event.eventName === "JournalPosted" && journal) {
        journal.post();
      } else if (event.eventName === "JournalVoided" && journal) {
        journal.void();
      }
    }

    return journal;
  }
}
