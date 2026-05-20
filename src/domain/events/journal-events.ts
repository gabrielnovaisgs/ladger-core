import type { IDomainEvent } from "./idomain-event";

export type JournalEntryLine = {
  accountId: string;
  direction: "DEBIT" | "CREDIT";
  amount: number; // integer in cents
  currency: string;
  index: number;
};

export type JournalCreatedPayload = {
  lines: JournalEntryLine[];
  description: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
};

export class JournalCreatedEvent implements IDomainEvent {
  public readonly eventName = "JournalCreated";
  public readonly version = 1;
  public readonly occurredAt: Date;
  public readonly aggregateId: string;

  constructor(
    public readonly journalId: string,
    public readonly lines: JournalEntryLine[],
    public readonly description: string,
    public readonly idempotencyKey: string,
    public readonly metadata?: Record<string, unknown>
  ) {
    this.aggregateId = journalId;
    this.occurredAt = new Date();
  }

  toPayload(): JournalCreatedPayload {
    return {
      lines: this.lines,
      description: this.description,
      idempotencyKey: this.idempotencyKey,
      metadata: this.metadata,
    };
  }
}

export class JournalPostedEvent implements IDomainEvent {
  public readonly eventName = "JournalPosted";
  public readonly occurredAt: Date;
  public readonly aggregateId: string;
  public readonly version = 1;

  constructor(journalId: string, public readonly postedAt: Date) {
    this.aggregateId = journalId;
    this.occurredAt = new Date();
  }
  toPayload() {
    return {
      postedAt: this.postedAt,
      version: this.version,
    }
  }
}

export class JournalVoidedEvent implements IDomainEvent {
  public readonly eventName = "JournalVoided";
  public readonly occurredAt: Date;
  public readonly aggregateId: string;
  public readonly version = 1;
  constructor(public readonly payload: { journalId: string, reason: string, voidedAt: Date}) {
    this.aggregateId = payload.journalId;
    this.occurredAt = new Date();
  }
  toPayload() {
    return {...this.payload, version: this.version}
  }
}