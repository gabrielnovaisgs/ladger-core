import { describe, it, expect } from "vitest";
import { Entry, EntryDirection } from "@domain/model/entry";
import { AccountId } from "@domain/model/account";
import { Money, Currency } from "@domain/model/money";

describe("Entry", () => {
  it("should create an entry with correct properties", () => {
    const accountId = AccountId.generate();
    const amount = Money.of(1500, Currency.BRL);
    
    const entry = Entry.create(
      accountId,
      EntryDirection.DEBIT,
      amount,
      0
    );

    expect(entry.accountId).toBe(accountId);
    expect(entry.direction).toBe(EntryDirection.DEBIT);
    expect(entry.amount).toBe(amount);
    expect(entry.position).toBe(0);
  });

  it("should be immutable", () => {
    const accountId = AccountId.generate();
    const amount = Money.of(1500, Currency.BRL);
    
    const entry = Entry.create(
      accountId,
      EntryDirection.CREDIT,
      amount,
      1
    );

    // Validate that the object is frozen (immutable)
    expect(Object.isFrozen(entry)).toBe(true);
    
    // In strict mode, modifying a frozen object throws an error
    expect(() => {
      // @ts-expect-error Testing immutability
      entry.position = 2;
    }).toThrow(TypeError);
  });
});
