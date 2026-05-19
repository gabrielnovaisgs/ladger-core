import { AccountId } from "./account";
import { Money } from "./money";

export enum EntryDirection {
  DEBIT = "DEBIT",
  CREDIT = "CREDIT",
}

export class Entry {
  private constructor(
    public readonly accountId: AccountId,
    public readonly direction: EntryDirection,
    public readonly amount: Money,
    public readonly position: number
  ) {
    Object.freeze(this);
  }

  public static create(
    accountId: AccountId,
    direction: EntryDirection,
    amount: Money,
    position: number
  ): Entry {
    return new Entry(accountId, direction, amount, position);
  }
}
