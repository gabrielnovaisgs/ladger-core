import type { IDomainEvent } from "@domain/events/idomain-event";
import { JournalId } from "@domain/model/journal";

export interface EventStore {
    append(journalId: JournalId, events: IDomainEvent[]): Promise<void>
    getEvents(journalId: JournalId): Promise<IDomainEvent[]>
    getAllSince(sequence: bigint): Promise<IDomainEvent[]>
}   