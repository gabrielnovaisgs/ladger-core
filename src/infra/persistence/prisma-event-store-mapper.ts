import type { JournalEvents } from "@prisma-generated/client";
import type { IDomainEvent } from "@domain/events/idomain-event";

export class PrismaEventStoreMapper {
    static toDomain(row: Partial<JournalEvents>): IDomainEvent {
        return {
            aggregateId: row.journalId ?? "",
            eventName: row.eventType ?? "",
            occurredAt: row.occurredAt ?? new Date(),
            version: Number(row.sequence ?? 0),
            toPayload: () => row.payload ?? {},
        }
    }
}