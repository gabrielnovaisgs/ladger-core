import { faker } from '@faker-js/faker'
import { Account, AccountId, AccountStatus, AccountType } from '@domain/model/account'
import { Currency } from '@domain/model/money'

const accountTypes = Object.values(AccountType)
const currencies = Object.values(Currency)

export function makeAccount(overrides?: {
  name?: string
  type?: AccountType
  currency?: Currency
  id?: string
  status?: AccountStatus
}): Account {
  return Account.open(
    overrides?.name ?? faker.finance.accountName(),
    overrides?.type ?? faker.helpers.arrayElement(accountTypes),
    overrides?.currency ?? faker.helpers.arrayElement(currencies),
    overrides?.id,
    overrides?.status ?? AccountStatus.ACTIVE
  )
}

export function makeAccountId(id?: string): AccountId {
  return id ? AccountId.fromString(id) : AccountId.generate()
}
