import type { IDomainEvent } from "./idomain-event";

export class AccountOpenedEvent implements IDomainEvent {
  readonly eventName = "AccountOpened";

  public readonly occurredAt: Date;
  public readonly aggregateId: string;
  public readonly version = 1;
  constructor(public readonly payload: { accountId: string; name: string; type: string; currency: string, openedAt: Date }) {
    this.aggregateId = payload.accountId;
    this.occurredAt = new Date();
  }
}

export class AccountClosedEvent implements IDomainEvent {
  readonly eventName = "AccountClosed";
  readonly occurredAt: Date;
  readonly aggregateId: string;
  public readonly version = 1;
  constructor(public readonly payload: { accountId: string; closedAt: Date, reason?: string}) {
    this.aggregateId = payload.accountId;
    this.occurredAt = new Date();
  }
}