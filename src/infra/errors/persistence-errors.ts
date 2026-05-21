import { InfraError } from "./infra-errors";

export class DuplicateJournalError extends InfraError {
  public readonly code = "DUPLICATE_JOURNAL_ERROR";
  constructor(journalId: string, idempotencyKey: string) {
    super(`A Journal with idempotency key ${idempotencyKey} already exists.`, {journalId, idempotencyKey});
    this.name = "DuplicateJournalError";
  }
} 