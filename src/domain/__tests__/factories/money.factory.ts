import { faker } from '@faker-js/faker'
import { Currency, Money } from '@domain/model/money'

const currencies = Object.values(Currency)

export function makeMoney(overrides?: { amount?: number; currency?: Currency }): Money {
  const currency = overrides?.currency ?? faker.helpers.arrayElement(currencies)
  const amount = overrides?.amount ?? faker.number.int({ min: 1, max: 100_000 })
  return Money.of(amount, currency)
}
