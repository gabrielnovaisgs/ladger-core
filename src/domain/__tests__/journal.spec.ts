import { describe, it, expect } from "vitest";
import { Journal, JournalId, JournalStatus } from "@domain/model/journal";
import { Entry, EntryDirection } from "@domain/model/entry";
import { AccountId } from "@domain/model/account";
import { Money, Currency } from "@domain/model/money";
import {
  JournalMinimumLinesError,
  JournalMustHaveDebitAndCreditError,
  JournalImbalancedError,
  JournalMixedCurrencyError,
  JournalAlreadyPostedError,
  JournalAlreadyVoidedError,
  VoidedJournalCannotBePostedError,
} from "@domain/errors/journal-errors";

describe("Journal", () => {
  const account1 = AccountId.generate();
  const account2 = AccountId.generate();
  const account3 = AccountId.generate();

  const createValidLines = () => [
    Entry.create(account1, EntryDirection.DEBIT, Money.of(1000, Currency.BRL), 0),
    Entry.create(account2, EntryDirection.CREDIT, Money.of(1000, Currency.BRL), 1),
  ];

  it("should create a valid pending journal", () => {
    const journal = Journal.create(
      JournalId.generate(),
      createValidLines(),
      "Payment for services",
      "idem-001",
      { user: "user-1" }
    );

    expect(journal.id).toBeDefined();
    expect(journal.status).toBe(JournalStatus.PENDING);
    expect(journal.postedAt).toBeNull();
    expect(journal.createdAt).toBeInstanceOf(Date);
    expect(journal.description).toBe("Payment for services");
    expect(journal.idempotencyKey).toBe("idem-001");
    expect(journal.metadata).toEqual({ user: "user-1" });
  });

  describe("Invariants during Post", () => {
    it("should successfully post a balanced journal", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Valid", "idem-key");
      journal.post();

      expect(journal.status).toBe(JournalStatus.POSTED);
      expect(journal.postedAt).toBeInstanceOf(Date);
    });

    it("should allow compound entries (1 debit : N credits)", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(1000, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.CREDIT, Money.of(700, Currency.BRL), 1),
        Entry.create(account3, EntryDirection.CREDIT, Money.of(300, Currency.BRL), 2),
      ];

      const journal = Journal.create(JournalId.generate(), lines, "Compound 1:N", "idem-key");
      expect(() => journal.post()).not.toThrow();
      expect(journal.status).toBe(JournalStatus.POSTED);
    });

    it("should allow compound entries (N debits : 1 credit)", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(600, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.DEBIT, Money.of(400, Currency.BRL), 1),
        Entry.create(account3, EntryDirection.CREDIT, Money.of(1000, Currency.BRL), 2),
      ];

      const journal = Journal.create(JournalId.generate(), lines, "Compound N:1", "idem-key");
      expect(() => journal.post()).not.toThrow();
      expect(journal.status).toBe(JournalStatus.POSTED);
    });

    it("should allow compound entries (N debits : M credits)", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(500, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.DEBIT, Money.of(500, Currency.BRL), 1),
        Entry.create(account3, EntryDirection.CREDIT, Money.of(700, Currency.BRL), 2),
        Entry.create(account1, EntryDirection.CREDIT, Money.of(300, Currency.BRL), 3),
      ];

      const journal = Journal.create(JournalId.generate(), lines, "Compound N:M", "idem-key");
      expect(() => journal.post()).not.toThrow();
      expect(journal.status).toBe(JournalStatus.POSTED);
    });

    it("should throw JournalMinimumLinesError if lines < 2", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(1000, Currency.BRL), 0),
      ];
      const journal = Journal.create(JournalId.generate(), lines, "Too few lines", "idem-key");

      expect(() => journal.post()).toThrow(JournalMinimumLinesError);
    });

    it("should throw JournalMustHaveDebitAndCreditError if missing DEBIT", () => {
      const lines = [
        Entry.create(account1, EntryDirection.CREDIT, Money.of(500, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.CREDIT, Money.of(500, Currency.BRL), 1),
      ];
      const journal = Journal.create(JournalId.generate(), lines, "Missing Debit", "idem-key");

      expect(() => journal.post()).toThrow(JournalMustHaveDebitAndCreditError);
    });

    it("should throw JournalMustHaveDebitAndCreditError if missing CREDIT", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(500, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.DEBIT, Money.of(500, Currency.BRL), 1),
      ];
      const journal = Journal.create(JournalId.generate(), lines, "Missing Credit", "idem-key");

      expect(() => journal.post()).toThrow(JournalMustHaveDebitAndCreditError);
    });

    it("should throw JournalImbalancedError if debits do not equal credits", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(1000, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.CREDIT, Money.of(900, Currency.BRL), 1),
      ];
      const journal = Journal.create(JournalId.generate(), lines, "Imbalanced", "idem-key");

      expect(() => journal.post()).toThrow(JournalImbalancedError);
    });

    it("should throw JournalMixedCurrencyError if currencies are mixed", () => {
      const lines = [
        Entry.create(account1, EntryDirection.DEBIT, Money.of(1000, Currency.BRL), 0),
        Entry.create(account2, EntryDirection.CREDIT, Money.of(1000, Currency.USD), 1),
      ];
      const journal = Journal.create(JournalId.generate(), lines, "Mixed currencies", "idem-key");
      expect(() => journal.post()).toThrow(JournalMixedCurrencyError);
    });
  });

  describe("Status Transitions", () => {
    it("should throw JournalAlreadyPostedError if posting an already posted journal", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Test", "idem-key");
      journal.post();

      expect(() => journal.post()).toThrow(JournalAlreadyPostedError);
    });

    it("should void a pending journal successfully", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Test", "idem-key");
      journal.void();

      expect(journal.status).toBe(JournalStatus.VOIDED);
    });

    it("should void a posted journal successfully", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Test", "idem-key");
      journal.post();
      journal.void();

      expect(journal.status).toBe(JournalStatus.VOIDED);
    });

    it("should throw JournalAlreadyVoidedError if voiding an already voided journal", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Test", "idem-key");
      journal.void();

      expect(() => journal.void()).toThrow(JournalAlreadyVoidedError);
    });

    it("should throw VoidedJournalCannotBePostedError if posting a voided journal", () => {
      const journal = Journal.create(JournalId.generate(), createValidLines(), "Test", "idem-key");
      journal.void();

      expect(() => journal.post()).toThrow(VoidedJournalCannotBePostedError);
    });
  });
});
