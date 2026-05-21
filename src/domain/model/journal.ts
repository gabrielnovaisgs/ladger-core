import { Entry, EntryDirection } from "./entry";
import { AccountId } from "./account";
import { Money, Currency } from "./money";
import { v4 as uuidV4 } from "uuid";
import {
  JournalMinimumLinesError,
  JournalMustHaveDebitAndCreditError,
  JournalImbalancedError,
  JournalMixedCurrencyError,
  JournalAlreadyPostedError,
  JournalAlreadyVoidedError,
  VoidedJournalCannotBePostedError,
} from "../errors/journal-errors";
import type { IDomainEvent } from "../events/idomain-event";
import {
  JournalCreatedEvent,
  JournalPostedEvent,
  JournalVoidedEvent,
  JournalEventType,
  type JournalCreatedPayload,
} from "../events/journal-events";

export enum JournalStatus {
  PENDING = "PENDING",
  POSTED = "POSTED",
  VOIDED = "VOIDED",
}

export class JournalId {
  private readonly __brand: "JournalId" = "JournalId";
  private constructor(public readonly value: string) {}

  public static generate(): JournalId {
    return new JournalId(uuidV4());
  }

  public static fromString(id: string): JournalId {
    return new JournalId(id);
  }

  public equals(other: JournalId): boolean {
    return this.value === other.value;
  }
}

export class Journal {
  private _uncommittedEvents: IDomainEvent[] = [];
  public postedAt: Date | null = null;
  public readonly createdAt: Date;

  private constructor(
    public readonly id: JournalId,
    public readonly lines: Entry[],
    public readonly description: string,
    public status: JournalStatus,
    public readonly idempotencyKey: string,
    public readonly metadata?: Record<string, any>,
    createdAt?: Date
  ) {
    this.createdAt = createdAt ?? new Date();
  }

  public static create(
    id: JournalId,
    lines: Entry[],
    description: string,
    idempotencyKey: string,
    metadata?: Record<string, any>
  ): Journal {
    const journal = new Journal(id, lines, description, JournalStatus.PENDING, idempotencyKey, metadata);

    journal._uncommittedEvents.push(
      new JournalCreatedEvent(
        id.value,
        lines.map((line, i) => ({
          accountId: line.accountId.value,
          direction: line.direction as "DEBIT" | "CREDIT",
          amount: line.amount.getAmount(),
          currency: line.amount.getCurrency(),
          index: line.position ?? i,
        })),
        description,
        idempotencyKey,
        metadata
      )
    );

    return journal;
  }

  public static reconstruct(
    rows: { journalId: string, eventType: string; payload: Record<string, unknown>; occurredAt: Date }[]
  ): Journal | null {
    let journal: Journal | null = null;

    for (const row of rows) {
      if (row.eventType === JournalEventType.JournalCreated) {
        const p = row.payload as JournalCreatedPayload;
        const lines = p.lines.map((l) =>
          Entry.create(
            AccountId.fromString(l.accountId),
            l.direction === "DEBIT" ? EntryDirection.DEBIT : EntryDirection.CREDIT,
            Money.of(l.amount, l.currency as Currency),
            l.index
          )
        );
        journal = new Journal(
          JournalId.fromString(row.journalId),
          lines,
          p.description,
          JournalStatus.PENDING,
          p.idempotencyKey,
          p.metadata,
          row.occurredAt
        );
      } else if (row.eventType === JournalEventType.JournalPosted && journal) {
        journal.status = JournalStatus.POSTED;
        journal.postedAt = new Date((row.payload as { postedAt: string }).postedAt);
      } else if (row.eventType === JournalEventType.JournalVoided && journal) {
        journal.status = JournalStatus.VOIDED;
      }
    }

    return journal;
  }

  public post(): void {
    if (this.status === JournalStatus.POSTED) throw new JournalAlreadyPostedError();
    if (this.status === JournalStatus.VOIDED) throw new VoidedJournalCannotBePostedError();

    this.validateInvariants();

    this.status = JournalStatus.POSTED;
    this.postedAt = new Date();
    this._uncommittedEvents.push(new JournalPostedEvent(this.id.value, this.postedAt));
  }

  public insertLine(entry: Entry): void {
    if (this.status !== JournalStatus.PENDING) throw new JournalAlreadyPostedError();
    this.lines.push(entry);
  }

  public void(): void {
    if (this.status === JournalStatus.VOIDED) throw new JournalAlreadyVoidedError();
    this.status = JournalStatus.VOIDED;
    this._uncommittedEvents.push(
      new JournalVoidedEvent({ journalId: this.id.value, reason: "voided", voidedAt: new Date() })
    );
  }

  public getUncommittedEvents(): IDomainEvent[] {
    return [...this._uncommittedEvents];
  }

  public clearUncommittedEvents(): void {
    this._uncommittedEvents = [];
  }

  private validateInvariants(): void {
    if (this.lines.length < 2) throw new JournalMinimumLinesError(this.lines.length);

    let hasDebit = false;
    let hasCredit = false;
    let totalDebit = 0;
    let totalCredit = 0;

    const expectedCurrency = this.lines[0]!.amount.getCurrency();

    for (const line of this.lines) {
      if (line.amount.getCurrency() !== expectedCurrency) {
        throw new JournalMixedCurrencyError(this.lines.map((l) => l.amount.getCurrency()));
      }
      if (line.direction === EntryDirection.DEBIT) {
        hasDebit = true;
        totalDebit += line.amount.getAmount();
      } else {
        hasCredit = true;
        totalCredit += line.amount.getAmount();
      }
    }

    if (!hasDebit || !hasCredit) throw new JournalMustHaveDebitAndCreditError();
    if (totalDebit !== totalCredit) throw new JournalImbalancedError(totalDebit, totalCredit);
  }
}
