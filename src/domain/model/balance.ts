import { AccountId } from "./account";
import { Currency } from "./money";

export class Balance {
  private constructor(
    public readonly accountId: AccountId,
    public readonly currency: Currency,
    public readonly amount: number,
    public readonly asOf: Date
  ) {
    Object.freeze(this);
  }

  /**
   * Balance is a read model. It is never written directly.
   * This method represents the restoration or projection of the state
   * derived from the event stream.
   */
  public static create(
    accountId: AccountId,
    currency: Currency,
    amount: number,
    asOf: Date
  ): Balance {
    return new Balance(accountId, currency, amount, asOf);
  }
}
