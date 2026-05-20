export interface IDomainEvent {
  readonly eventName: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
  readonly version: number;

  toPayload(): InputJsonObject
}