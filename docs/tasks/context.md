# Accumulated Context

This file is maintained by the backlog-agent. Update it whenever implementation
decisions deviate from what the task cards described, or when new ADRs are generated.

---

## Implementation decisions (per task)

### LEDGER-001
- `JournalLine` was renamed to `Entry` in the implementation.
- Money uses integer cents, never float.
- Invariants implemented: zero-sum, minimum 2 legs, at least 1 DEBIT and 1 CREDIT.
- Unit and property-based tests with fast-check passing.
- Factories created for all domain models.

### LEDGER-002
- ORM: Prisma (not raw SQL).
- Testcontainers instead of docker-compose.test.yml for integration tests.
- Mappers separated by entity: `prisma-account-mapper.ts`, `prisma-event-store-mapper.ts`.
- Migration sequence: initial_schema → constraint_entries_amount_positive →
  remove_journal_events_unique_journalid → journal_posted_at_and_voided_at_optional →
  update_account_status → update_timezone.
- `infra-setup-test.ts` centralizes Testcontainers setup.

### LEDGER-003
- `EventSource` interface defined at `src/domain/projection/event-source.ts`.
- `PollingEventSource` implemented in `src/infra/projection/`.
- `BalanceProjection` receives `EventSource` via dependency injection.
- `ProjectionRunner` with graceful shutdown.
- `BalanceQuery` interface in domain, `PrismaBalanceQuery` in infra.
- Optimistic locking on balances via `version` column.

---

## ADRs generated

| ADR | Title | File |
|---|---|---|
| ADR-001 | Double-entry with event sourcing | `docs/adr/001-double-entry-event-sourcing.md` |
| ADR-002 | Compound entries and Journal/Entry model | `docs/adr/002-persistence-layer-event-store-and-read-models.md` |
| ADR-003 | Projection: polling now, Kafka in LEDGER-006 | — (to be written) |

### ADR-001 — Double-entry with event sourcing
Decision to use event sourcing instead of state-based ledger.
Source of truth is the event store (journal_events, append-only).
Current state always derived from replay or snapshot.

### ADR-002 — Compound entries and Journal/Entry model
Journal is the aggregate root with N Entry legs (renamed from JournalLine).
Zero-sum invariant is enforced in the Journal, not in the Entry.
Allows splits (1 debit : N credits) needed for marketplaces and payment gateways.

### ADR-003 — Projection: polling now, Kafka in LEDGER-006
PollingEventSource as initial implementation for simplicity.
EventSource interface guarantees that the switch to KafkaEventSource will be surgical.
Trade-off documented: eventual latency up to 500ms acceptable for portfolio.
Migration plan to Kafka described in ADR.
