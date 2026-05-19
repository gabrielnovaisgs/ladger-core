import type { IDomainEvent } from "./idomain-event";

export class BalanceUpdatedEvent implements IDomainEvent {
    public readonly eventName = "BalanceUpdated";
    public readonly occurredAt: Date;
    public readonly aggregateId: string;
    public readonly version = 1;

    constructor(public readonly payload: { accountId: string, currency: string, amount: number, asOf: Date }) {
        this.aggregateId = payload.accountId;
        this.occurredAt = new Date();
    }
}