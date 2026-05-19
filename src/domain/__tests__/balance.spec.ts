import { describe, it, expect } from "vitest";
import { Balance } from "@domain/model/balance";
import { AccountId } from "@domain/model/account";
import { Currency } from "@domain/model/money";

describe("Balance (Read Model)", () => {
  it("should create a balance read model", () => {
    const accountId = AccountId.generate();
    const asOf = new Date();
    
    const balance = Balance.create(
      accountId,
      Currency.BRL,
      15000, // 150.00 BRL in cents
      asOf
    );

    expect(balance.accountId).toBe(accountId);
    expect(balance.currency).toBe(Currency.BRL);
    expect(balance.amount).toBe(15000);
    expect(balance.asOf).toBe(asOf);
  });

  it("should be immutable", () => {
    const accountId = AccountId.generate();
    
    const balance = Balance.create(
      accountId,
      Currency.USD,
      5000,
      new Date()
    );

    // Ensure the read model cannot be mutated
    expect(Object.isFrozen(balance)).toBe(true);

    expect(() => {
      // @ts-expect-error
      balance.amount = 10000;
    }).toThrow(TypeError);
  });
});
