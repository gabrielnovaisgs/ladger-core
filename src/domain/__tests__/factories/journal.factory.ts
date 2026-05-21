import { faker } from '@faker-js/faker'
import { Journal, JournalId } from '@domain/model/journal'
import { Entry, EntryDirection } from '@domain/model/entry'
import { Currency } from '@domain/model/money'
import { makeAccountId } from './account.factory'
import { makeMoney } from './money.factory'

export function makeJournalId(id?: string): JournalId {
  return id ? JournalId.fromString(id) : JournalId.generate()
}

export function makeJournal(overrides?: {
  id?: JournalId
  lines?: Entry[]
  description?: string
  idempotencyKey?: string
  metadata?: Record<string, unknown>
}): Journal {
  const currency = faker.helpers.arrayElement(Object.values(Currency))
  const amount = faker.number.int({ min: 1, max: 100_000 })

  const defaultLines = [
    Entry.create(makeAccountId(), EntryDirection.DEBIT, makeMoney({ amount, currency }), 0),
    Entry.create(makeAccountId(), EntryDirection.CREDIT, makeMoney({ amount, currency }), 1),
  ]

  return Journal.create(
    overrides?.id ?? makeJournalId(),
    overrides?.lines ?? defaultLines,
    overrides?.description ?? faker.lorem.sentence(),
    overrides?.idempotencyKey ?? faker.string.uuid(),
    overrides?.metadata
  )
}
