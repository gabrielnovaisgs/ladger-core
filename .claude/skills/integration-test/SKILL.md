---
name: integration-test
description: Use when writing, running, or debugging integration tests in LedgerCore. Triggers on "write an integration test", "add a test for the repository", "test with real database", "Testcontainers", or "bun test:infra".
---

# Integration Testing in LedgerCore

LedgerCore uses **Testcontainers** to spin up real PostgreSQL (and Redis, Kafka as they are added) for integration tests. No mocks for the database layer — if a repository test passes, it passed against a real database.

## Test commands

```bash
bun test              # all tests (domain + infra)
bun test:domain       # domain unit and property-based tests only
bun test:infra        # integration tests only (requires Docker)
bun test:e2e          # end-to-end tests (requires Docker)
```

## Setup: how Testcontainers is wired

All Testcontainers setup is centralized in `src/infra/test/infra-setup-test.ts`. Every integration test file imports from there — do not duplicate container setup.

```typescript
import { setupInfra, teardownInfra, getPrisma } from '../test/infra-setup-test'

beforeAll(async () => { await setupInfra() })
afterAll(async () => { await teardownInfra() })
```

## Isolation between tests

Truncate all relevant tables in a `beforeEach` — never rely on test ordering or leftover state:

```typescript
beforeEach(async () => {
  const prisma = getPrisma()
  await prisma.$executeRaw`TRUNCATE journal_events, journals, entries, balances, accounts, idempotency_keys RESTART IDENTITY CASCADE`
})
```

## What to test in integration tests

Focus on the contract between the repository and the database — not domain logic (that belongs in unit tests):

| Scenario | What to assert |
|---|---|
| `save()` then `findById()` | Returns the exact entity saved |
| `save()` twice with same idempotency key | Returns the original, no duplicate |
| `findById()` with unknown id | Returns `null`, does not throw |
| Constraint violations (e.g., negative amount) | Throws a typed domain error, not a Prisma error |
| Concurrent saves (optimistic locking) | Second write fails with version conflict |

## Naming convention

```
src/infra/persistence/__tests__/
├── prisma-journal-repository.spec.ts
├── prisma-account-repository.spec.ts
└── prisma-event-store.spec.ts
```

Integration test files go in `__tests__/` next to the implementation they test.

## Amounts in tests

Always use `BigInt` literals for amounts — never plain numbers:

```typescript
// ✅ correct
amount: 10000n  // R$ 100.00

// ❌ wrong — TypeScript will catch this but be explicit
amount: 10000
```

## Adding a new container (Redis, Kafka)

When a new LEDGER task introduces a new infrastructure dependency:
1. Add the container to `infra-setup-test.ts` alongside PostgreSQL.
2. Export a getter (e.g., `getRedis()`) following the same pattern as `getPrisma()`.
3. Add the new service to the `TRUNCATE` / cleanup logic in `afterAll`.
4. Update this skill with the new getter.

## Common footguns

- **Docker not running**: Testcontainers fails with a cryptic error. Check `docker ps` first.
- **Port conflicts**: Testcontainers picks random ports — never hardcode a port in tests.
- **Missing `await` on cleanup**: Leaving containers running between test runs slows CI. Always `await teardownInfra()` in `afterAll`.
- **Testing Prisma errors instead of domain errors**: Repositories should catch Prisma-specific errors and re-throw as domain errors. Test the domain error, not the Prisma error.
