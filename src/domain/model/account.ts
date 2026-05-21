import { AccountAlreadyClosedError, AccountInvalidIDError } from "../errors/account-errors";
import type { Currency } from "./money";
import { v4 as uuidV4, validate as validateUUID } from "uuid";

export enum AccountType {
  ASSET = "ASSET",
  LIABILITY = "LIABILITY",
  EQUITY = "EQUITY",
  REVENUE = "REVENUE",
  EXPENSE = "EXPENSE",
}
export enum AccountStatus {
  ACTIVE = "ACTIVE",
  CLOSED = "CLOSED",
}


export class Account {
  private constructor(
    public readonly id: AccountId,
    public readonly name: string,
    public readonly type: AccountType,
    public readonly currency: Currency,
    private _status: AccountStatus,
    private _closedAt?: Date
  ) {}

  public static open(
    name: string,
    type: AccountType,
    currency: Currency,
    id?: string,
    status: AccountStatus = AccountStatus.ACTIVE
  ): Account {
    const accountId = id ? AccountId.fromString(id) : AccountId.generate();
    return new Account(accountId, name, type, currency, status);
  }

  public get status(): AccountStatus {
    return this._status;
  }

  public get closedAt(): Date | undefined {
    return this._closedAt;
  }

  public close(): void {
    if (this._status === AccountStatus.CLOSED) {
      throw new AccountAlreadyClosedError(this.id);
    }
    this._closedAt = new Date();
    this._status = AccountStatus.CLOSED;
  }
}


export class AccountId {
  private readonly __brand: 'AccountId' = 'AccountId';
  private constructor(
    public readonly value: string,
  ) {}

  public static generate(): AccountId {
    return new AccountId(uuidV4());
  }

  public static fromString(id: string): AccountId {
    if (!id || !validateUUID(id)) {
      throw new AccountInvalidIDError(id);
    }
    return new AccountId(id);
  }

  public equals(other: AccountId): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}