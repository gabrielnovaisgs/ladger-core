// money.ts
type Currency = "BRL" | "USD" | "EUR";

export class Money {
  private constructor(
    private readonly amount: number,
    private readonly currency: Currency,
  ) {}

  public static of(amount: number, currency: Currency): Money {
    return new Money(amount, currency);
  }
}
