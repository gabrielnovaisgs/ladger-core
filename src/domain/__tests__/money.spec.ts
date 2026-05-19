// money.spec.ts
import { describe, it, expect } from "vitest";
import { Money } from "@domain/model/money";
import { AmountMustBeAnIntegerError, CurrencyMismatchError } from "@domain/errors/money-errors";

describe("Money", () => {
  it("should create a money object", () => {
    const money = Money.of(100, "BRL");
    expect(money).toBeInstanceOf(Money);
    expect(money).toEqual({ amount: 100, currency: "BRL" });
  });

  describe("Arithmetic operations", ()=> {
    it("should add two money objects with the same currency", () => {
      const money = Money.of(100, "BRL");
      const other = Money.of(200, "BRL");
      const result = money.add(other);
      expect(result).toEqual(Money.of(300, "BRL"));
    });
  
    it("should subtract two money objects with the same currency", () => {
      const money = Money.of(100, "BRL");
      const other = Money.of(200, "BRL");
      const result = money.subtract(other);
      expect(result).toEqual(Money.of(-100, "BRL"));
    });
  
    it("should return true if two money objects have the same currency", () => {
      const money = Money.of(100, "BRL");
      const other = Money.of(100, "BRL");
      expect(money.equals(other)).toBe(true);
    });
  
    it("should return false if two money objects have different currencies", () => {
      const money = Money.of(100, "BRL");
      const other = Money.of(100, "USD");
      expect(money.equals(other)).toBe(false);
    });
  })


  describe('Errors', ()=> {
    it('should throw an error if amount is not an integer', ()=> {
      expect(() => Money.of(100.5, 'BRL')).toThrow(AmountMustBeAnIntegerError);

    })

    it('should throw an error if currencies do not match', ()=> {
      const money = Money.of(100, 'BRL');
      const other = Money.of(200, 'USD');
   
      expect(() => money.add(other)).toThrow(CurrencyMismatchError);
      expect(() => money.subtract(other)).toThrow(CurrencyMismatchError);

    })
  })
});
