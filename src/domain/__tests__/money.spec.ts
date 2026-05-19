// money.spec.ts
import { describe, it, expect } from "vitest";
import { Money } from "@domain/model/money";

describe("Money", () => {
  it("should create a money object", () => {
    const money = Money.of(100, "BRL");
    expect(money).toBeInstanceOf(Money);
    expect(money).toEqual({ amount: 100, currency: "BRL" });
  });
});
