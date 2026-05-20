import { faker } from '@faker-js/faker'
import { Entry, EntryDirection } from '@domain/model/entry'
import type { AccountId } from '@domain/model/account'
import type { Money } from '@domain/model/money'
import { makeAccountId } from './account.factory'
import { makeMoney } from './money.factory'

const directions = Object.values(EntryDirection)

export function makeEntry(overrides?: {
  accountId?: AccountId
  direction?: EntryDirection
  amount?: Money
  position?: number
}): Entry {
  return Entry.create(
    overrides?.accountId ?? makeAccountId(),
    overrides?.direction ?? faker.helpers.arrayElement(directions),
    overrides?.amount ?? makeMoney(),
    overrides?.position ?? faker.number.int({ min: 0, max: 100 })
  )
}
