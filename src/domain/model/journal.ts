import { Entry, EntryDirection } from "./entry";
import { Currency } from "./money";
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
  public postedAt: Date | null = null;
  public readonly createdAt: Date;

  private constructor(
    public readonly id: JournalId,
    public readonly lines: Entry[],
    public readonly description: string,
    public status: JournalStatus,
    public readonly idempotencyKey: string,
    public readonly metadata?: Record<string, any>
  ) {
    this.createdAt = new Date();
  }

  public static create(
    id: JournalId,
    lines: Entry[],
    description: string,
    idempotencyKey: string,
    metadata?: Record<string, any>
  ): Journal {
    return new Journal(
      id,
      lines,
      description,
      JournalStatus.PENDING,
      idempotencyKey,
      metadata
    );
  }

  public post(): void {
    if (this.status === JournalStatus.POSTED) {
      throw new JournalAlreadyPostedError();
    }
    if (this.status === JournalStatus.VOIDED) {
      throw new VoidedJournalCannotBePostedError();
    }

    this.validateInvariants();

    this.status = JournalStatus.POSTED;
    this.postedAt = new Date();
  }

  public insertLine(entry: Entry): void {
    if (this.status !== JournalStatus.PENDING) {
      throw new JournalAlreadyPostedError();
    }
    this.lines.push(entry);
    
  }

  public void(): void {
    if (this.status === JournalStatus.VOIDED) {
      throw new JournalAlreadyVoidedError();
    }
    // We can void a PENDING or POSTED journal.
    this.status = JournalStatus.VOIDED;
  }

  private validateInvariants(): void {
  
    if (this.lines.length < 2) {
      throw new JournalMinimumLinesError(this.lines.length);
    }
 
    let hasDebit = false;
    let hasCredit = false;
    let totalDebit = 0;
    let totalCredit = 0;
    
    // Check first currency to ensure all match
    const expectedCurrency = this.lines[0]!.amount.getCurrency();

    for (const line of this.lines) {
      if (line.amount.getCurrency() !== expectedCurrency) {
        throw new JournalMixedCurrencyError(this.lines.map((line) => line.amount.getCurrency()));
      }

      if (line.direction === EntryDirection.DEBIT) {
        hasDebit = true;
        totalDebit += line.amount.getAmount();
      } else if (line.direction === EntryDirection.CREDIT) {
        hasCredit = true;
        totalCredit += line.amount.getAmount();
      }
    }

    if (!hasDebit || !hasCredit) {
      throw new JournalMustHaveDebitAndCreditError();
    }

    if (totalDebit !== totalCredit) {
      throw new JournalImbalancedError(totalDebit, totalCredit);
    }
  }
}
