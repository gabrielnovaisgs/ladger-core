import type { JournalEvents, PrismaClient } from "@prisma-generated/client";
import type { EventStoreRepository } from "@domain/repository/event-store-repository";
import type { IDomainEvent } from "@domain/events/idomain-event";
import type { JournalId } from "@domain/model/journal";
import { PrismaEventStoreMapper } from "./prisma-event-store-mapper";

export class PrismaEventStore implements EventStoreRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async append(journalId: JournalId, events: IDomainEvent[]): Promise<void> {
    if (events.length === 0) return;

    await this.prisma.journalEvents.createMany({
      data: events.map((event) => ({
        journalId: journalId.value,
        eventType: event.eventName,
        payload: event.toPayload(),
        metadata: {},
        occurredAt: event.occurredAt,
      })),
    });
  }

  async getEvents(journalId: JournalId): Promise<IDomainEvent[]> {
    const rows = await this.prisma.journalEvents.findMany({
      where: { journalId: journalId.value },
      orderBy: { sequence: "asc" },
      select: {
        occurredAt: true,
        eventType: true,
        payload: true,
      }
    });
  
    return rows.map(PrismaEventStoreMapper.toDomain);
  }

  async getAllSince(sequence: bigint): Promise<IDomainEvent[]> {
    const rows = await this.prisma.journalEvents.findMany({
      where: { sequence: { gt: sequence } },
      orderBy: { sequence: "asc" },
      select: {
        id: true,
        payload: true,
        sequence: true,
        eventType: true,
        metadata: true,
        occurredAt: true,
        journalId: true
      }
    });
    return rows.map((row) => PrismaEventStoreMapper.toDomain(row));
  }
}
