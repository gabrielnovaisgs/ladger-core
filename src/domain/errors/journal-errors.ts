import type { Currency } from "../model/money";
import { DomainError } from "./domain-errors";

export class JournalMinimumLinesError extends DomainError {
  public readonly code = "JOURNAL_MINIMUM_LINES_ERROR";
  constructor(linesCount: number) {
    super(`A Journal must have at least two JournalLines. Received ${linesCount}.`,
       { linesCount });
    this.name = "JournalMinimumLinesError";
  }
}

export class JournalMustHaveDebitAndCreditError extends DomainError {
  public readonly code = "JOURNAL_MUST_HAVE_DEBIT_AND_CREDIT_ERROR";
  constructor() {
    super("A Journal must have at least one DEBIT leg and one CREDIT leg.");
    this.name = "JournalMustHaveDebitAndCreditError";
  }
}

export class JournalImbalancedError extends DomainError {
  public readonly code = "JOURNAL_IMBALANCED_ERROR";
  constructor(totalDebit: number, totalCredit: number) {
    super(`The sum of all DEBIT amounts must equal the sum of all CREDIT amounts.`, 
      { totalDebit, totalCredit});
    this.name = "JournalImbalancedError";
  }
}

export class JournalMixedCurrencyError extends DomainError {
  public readonly code = "JOURNAL_MIXED_CURRENCY_ERROR";
  constructor(currencies: Currency[]) {
    super(`All JournalLines within a Journal must share the same currency.`,
      {currencies: currencies}
    );
    this.name = "JournalMixedCurrencyError";
  }
}

export class JournalAlreadyPostedError extends DomainError {
  public readonly code = "JOURNAL_ALREADY_POSTED_ERROR";
  constructor() {
    super("A Journal in POSTED status cannot be posted again.");
    this.name = "JournalAlreadyPostedError";
  }
}

export class JournalAlreadyVoidedError extends DomainError {
  public readonly code = "JOURNAL_ALREADY_VOIDED_ERROR";
  constructor() {
    super("A Journal in VOIDED status cannot be voided again.");
    this.name = "JournalAlreadyVoidedError";
  }
}

export class VoidedJournalCannotBePostedError extends DomainError {
  public readonly code = "VOIDED_JOURNAL_CANNOT_BE_POSTED_ERROR";
  constructor() {
    super("A Journal in VOIDED status cannot be posted.");
    this.name = "VoidedJournalCannotBePostedError";
  }
}
