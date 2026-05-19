import { AmountMustBeAnIntegerError, CurrencyMismatchError } from "../errors/money-errors";

// money.ts
type Currency = "BRL" | "USD" | "EUR";

export class Money {
  private static readonly ISO_CURRENCIES = ["BRL", "USD", "EUR"];
  private constructor(
    private readonly amount: number,
    private readonly currency: Currency,
  ) {}

  public static of(amount: number, currency: Currency): Money {
    this.ensureIsInteger(amount);

    return new Money(amount, currency);
  }

  private static ensureIsInteger(amount: number): void {
    if (!Number.isInteger(amount)) {
      throw new AmountMustBeAnIntegerError(amount);
    }
  }

  private ensureIsSameCurrency(money: Money): void {
    if (this.currency !== money.currency) {
      throw new CurrencyMismatchError(this.currency, money.currency);
    }
  }

  public add(other: Money): Money {
    this.ensureIsSameCurrency(other);

    return Money.of(this.amount + other.amount, this.currency);
  }

  public subtract(other: Money): Money {
    this.ensureIsSameCurrency(other);

    return Money.of(this.amount - other.amount, this.currency);
  }

  public equals(other: Money): boolean {
    return this.amount === other.amount && this.currency === other.currency;
  }
}
