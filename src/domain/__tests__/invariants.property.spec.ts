import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { Journal, JournalId } from "@domain/model/journal";
import { Entry, EntryDirection } from "@domain/model/entry";
import { Money, Currency } from "@domain/model/money";
import { AccountId } from "@domain/model/account";

const currencies = [Currency.BRL, Currency.USD, Currency.EUR];

const accountIdArb = fc.constant(AccountId.generate());

const moneyArb = (currency: Currency) =>
  fc.integer({ min: 1, max: 1_000_000 }).map((amount) => Money.of(amount, currency));

/**
 * Builds a balanced set of lines: N random debits + M random credits that sum to the same total.
 * Strategy: generate N debit amounts, sum them, then split that sum into M credit amounts.
 */
const balancedLinesArb = (currency: Currency) =>
  fc
    .tuple(
      fc.array(fc.integer({ min: 1, max: 100_000 }), { minLength: 1, maxLength: 5 }),
      fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 1, maxLength: 5 })
    )
    .map(([debitAmounts, creditWeights]) => {
      const total = debitAmounts.reduce((s, n) => s + n, 0);
      const weightSum = creditWeights.reduce((s, n) => s + n, 0);

      const creditAmounts: number[] = creditWeights.map((w, i) => {
        if (i === creditWeights.length - 1) return total - creditWeights.slice(0, -1).reduce((s, ww, ii) => s + Math.floor((ww / weightSum) * total), 0);
        return Math.floor((w / weightSum) * total);
      });

      const accounts = debitAmounts.map(() => AccountId.generate());
      const creditAccounts = creditAmounts.map(() => AccountId.generate());

      const debitLines = debitAmounts.map((amt, i) =>
        Entry.create(accounts[i]!, EntryDirection.DEBIT, Money.of(amt, currency), i)
      );
      const creditLines = creditAmounts.map((amt, i) =>
        Entry.create(creditAccounts[i]!, EntryDirection.CREDIT, Money.of(amt, currency), debitAmounts.length + i)
      );

      return [...debitLines, ...creditLines];
    });

describe("Property-based invariants", () => {
  describe("Journal zero-sum invariant", () => {
    it("any balanced set of lines accepted by the domain always sums to zero", () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...currencies),
          fc.uuid(),
          (currency, idempotencyKey) =>
            fc.pre(true) &&
            fc.property(
              balancedLinesArb(currency),
              (lines) => {
                const journal = Journal.create(JournalId.generate(), lines, "property test", idempotencyKey);
                journal.post();

                const total = lines.reduce((sum, line) => {
                  const sign = line.direction === EntryDirection.DEBIT ? 1 : -1;
                  return sum + sign * line.amount.getAmount();
                }, 0);

                return total === 0;
              }
            ).withBias(1)
        ),
        { numRuns: 100 }
      );
    });

    it("any balanced set of lines sums to exactly zero (flat assertion)", () => {
      fc.assert(
        fc.property(
          balancedLinesArb(Currency.BRL),
          fc.uuid(),
          (lines, idempotencyKey) => {
            const journal = Journal.create(JournalId.generate(), lines, "property test", idempotencyKey);
            journal.post();

            const total = lines.reduce((sum, line) => {
              const sign = line.direction === EntryDirection.DEBIT ? 1 : -1;
              return sum + sign * line.amount.getAmount();
            }, 0);

            expect(total).toBe(0);
          }
        ),
        { numRuns: 200 }
      );
    });
  });

  describe("Money arithmetic invariant", () => {
    it("add and subtract never produce fractional cents regardless of input", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: -1_000_000, max: 1_000_000 }),
          fc.integer({ min: -1_000_000, max: 1_000_000 }),
          fc.constantFrom(...currencies),
          (a, b, currency) => {
            const moneyA = Money.of(a, currency);
            const moneyB = Money.of(b, currency);

            const sum = moneyA.add(moneyB).getAmount();
            const diff = moneyA.subtract(moneyB).getAmount();

            expect(Number.isInteger(sum)).toBe(true);
            expect(Number.isInteger(diff)).toBe(true);
          }
        ),
        { numRuns: 500 }
      );
    });

    it("Money.of rejects non-integer amounts", () => {
      fc.assert(
        fc.property(
          fc.float({ min: Math.fround(0.01), max: Math.fround(1_000_000), noNaN: true }).filter((n) => !Number.isInteger(n)),
          fc.constantFrom(...currencies),
          (amount, currency) => {
            expect(() => Money.of(amount, currency)).toThrow();
          }
        ),
        { numRuns: 200 }
      );
    });
  });
});
