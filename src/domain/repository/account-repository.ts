import { Account, AccountId } from "@domain/model/account";

export interface AccountRepository {
  save(account: Account): Promise<void>;
  findById(id: AccountId): Promise<Account | null>;
}