import { describe, it, expect } from "vitest";
import { Account, AccountType, AccountStatus, AccountId } from "@domain/model/account";
import { Currency } from "@domain/model/money";
import { v4 as uuidV4 } from "uuid"
import { AccountAlreadyClosedError, AccountInvalidIDError } from "../errors/account-errors";

describe('Account', () => {
  it('should be created with correct properties', () => {
    const accountId = uuidV4()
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

describe('AccountId (Branded Type)', () => {
  it('should generate a valid AccountId', () => {
    const id = AccountId.generate();
    expect(id).toBeInstanceOf(AccountId);
    expect(id.value).toBeDefined();
  });

  it('should create from a valid UUID string', () => {
    const validUuid = uuidV4();
    const id = AccountId.fromString(validUuid);
    expect(id.value).toBe(validUuid);
  });

  it('should correctly compare two identical AccountIds', () => {
    const validUuid = uuidV4();
    const id1 = AccountId.fromString(validUuid);
    const id2 = AccountId.fromString(validUuid);
    
    expect(id1.equals(id2)).toBe(true);
  });
});