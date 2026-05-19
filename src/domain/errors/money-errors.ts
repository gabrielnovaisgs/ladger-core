import { DomainError } from "./domain-errors";


export class CurrencyMismatchError extends DomainError {
  public readonly code = "CURRENCY_MISMATCH_ERROR";

  constructor(expected: string, received: string) {
    super(
      `Cannot perform arithmetic operations between different currencies: ${expected} and ${received}`,
      { expected_currency: expected, received_currency: received }
    );
    this.name = "CurrencyMismatchError";
  }
}

export class AmountMustBeAnIntegerError extends DomainError {
  public readonly code = "AMOUNT_MUST_BE_AN_INTEGER_ERROR";

  constructor(amount: number) {
    super(`Amount must be an integer: ${amount}`, { amount });
    this.name = "AmountMustBeAnIntegerError";
  }
}