import type { IDomainEvent } from "@domain/events/idomain-event";
import type { JournalId } from "@domain/model/journal";

export interface EventStoreRepository {
  append(journalId: JournalId, events: IDomainEvent[]): Promise<void>;
  getEvents(journalId: JournalId): Promise<IDomainEvent[]>;
  getAllSince(sequence: bigint): Promise<IDomainEvent[]>;
}