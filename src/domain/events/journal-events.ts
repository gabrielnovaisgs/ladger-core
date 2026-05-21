import type { IDomainEvent } from "./idomain-event";





export enum JournalEventType {
  JournalCreated = "JournalCreated",
  JournalPosted = "JournalPosted",
  JournalVoided = "JournalVoided",
}

export type JournalCreatedPayload = {
  lines: JournalEntryLine[];
  description: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
  version: number;
};

export type JournalEntryLine = {
  accountId: string;
  direction: "DEBIT" | "CREDIT";
  amount: number; // integer in cents
  currency: string;
  index: number;
};

export class JournalCreatedEvent implements IDomainEvent {
  public readonly eventName: JournalEventType = JournalEventType.JournalCreated;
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
      metadata: this.metadata ?? {},
      version: this.version,
    };
  }
}

export type JournalPostedPayload = {
  postedAt: Date;
  version: number;
};

export class JournalPostedEvent implements IDomainEvent {
  public readonly eventName = JournalEventType.JournalPosted;
  public readonly occurredAt: Date;
  public readonly aggregateId: string;
  public readonly version = 1;

  constructor(journalId: string, public readonly postedAt: Date) {
    this.aggregateId = journalId;
    this.occurredAt = new Date();
  }
  toPayload(): JournalPostedPayload {
    return {
      postedAt: this.postedAt,
      version: this.version,
    }
  }
}

export type JournalVoidedPayload = {
  journalId: string;
  reason: string;
  voidedAt: Date;
  version: number;
};

export class JournalVoidedEvent implements IDomainEvent {
  public readonly eventName = JournalEventType.JournalVoided;
  public readonly occurredAt: Date;
  public readonly aggregateId: string;
  public readonly version = 1;
  constructor(public readonly payload: { journalId: string, reason: string, voidedAt: Date}) {
    this.aggregateId = payload.journalId;
    this.occurredAt = new Date();
  }
  toPayload(): JournalVoidedPayload {
    return {...this.payload, version: this.version}
  }
}