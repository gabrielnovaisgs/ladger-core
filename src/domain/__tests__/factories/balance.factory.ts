import { faker } from '@faker-js/faker'
import { Balance } from '@domain/model/balance'
import type { AccountId } from '@domain/model/account'
import { Currency } from '@domain/model/money'
import { makeAccountId } from './account.factory'

const currencies = Object.values(Currency)

export function makeBalance(overrides?: {
  accountId?: AccountId
  currency?: Currency
  amount?: number
  asOf?: Date
}): Balance {
  return Balance.create(
    overrides?.accountId ?? makeAccountId(),
    overrides?.currency ?? faker.helpers.arrayElement(currencies),
    overrides?.amount ?? faker.number.int({ min: 0, max: 1_000_000 }),
    overrides?.asOf ?? faker.date.recent()
  )
}
