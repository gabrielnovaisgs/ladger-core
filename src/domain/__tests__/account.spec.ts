import { describe, it, expect } from "vitest";
import { Account, AccountType, AccountStatus, AccountId } from "@domain/model/account";
import { Currency } from "@domain/model/money";
import { randomUUID } from "crypto"
import { AccountAlreadyClosedError, AccountInvalidIDError } from "../errors/account-errors";

describe('Account', () => {
  it('should be created with correct properties', () => {
    const accountId = randomUUID()
    const account = Account.open(
      "Main Asset Account",
      AccountType.ASSET,
      Currency.BRL,
      accountId
    );

    expect(account.id.equals(AccountId.fromString(accountId))).toBe(true);
    expect(account.name).toBe("Main Asset Account");
    expect(account.type).toBe(AccountType.ASSET);
    expect(account.currency).toBe(Currency.BRL);
    expect(account.status).toBe(AccountStatus.ACTIVE);
  });

  it('should be able to open and close an account', () => {
    const account = Account.open(
      "Operating Expense",
      AccountType.EXPENSE,
      Currency.USD
    );

    expect(account.status).toBe(AccountStatus.ACTIVE);

    account.close();

    expect(account.status).toBe(AccountStatus.CLOSED);
  });

  it('should throw an error when trying to close an already closed account', () => {
    const account = Account.open(
      "Operating Expense",
      AccountType.EXPENSE,
      Currency.USD
    );

    account.close();

    expect(account.status).toBe(AccountStatus.CLOSED);

    expect(() => account.close()).toThrow(AccountAlreadyClosedError);
  });

  it('should throw an error when trying to open an account with an invalid id', () => {
    expect(() => Account.open(
      "Operating Expense",
      AccountType.EXPENSE,
      Currency.USD,
      "invalid-id"
    )).toThrow(AccountInvalidIDError);

  });
});