# ADR-002: Persistence Layer — Event Store and Read Models
## Status
Accepted (May 2026)

## Context

ADR-001 established LedgerCore's domain model: Journal as aggregate root, Entry as immutable leg, Money as value object, and all invariants enforced in memory. With the domain layer in place, the persistence layer must translate those decisions into a database schema without undermining them.

The core tension is between two legitimate database patterns:

**State-based persistence** stores the current snapshot of an entity. Simple to query, but loses history. A bug that corrupts a balance cannot be detected or rolled back because the original facts no longer exist.

**Event-sourced persistence** stores the sequence of facts that produced the current state. The snapshot is always derivable. Any bug in a projection can be corrected by replaying events from the beginning.

LedgerCore requires forensic auditability and the ability to reconstruct balances at any past point in time. State-based persistence cannot satisfy these requirements without a parallel audit log — which effectively duplicates the event store at higher complexity.

## Decision

We will implement a two-layer persistence model following CQRS:

### Write side — event store

A single append-only table `journal_events` holds every domain event emitted by the Journal aggregate. Each row is immutable: there are no `UPDATE` or `DELETE` operations on this table, ever.

```
journal_events
  id          UUID PRIMARY KEY
  journal_id  UUID NOT NULL
  event_type  TEXT NOT NULL        -- 'JournalCreated' | 'JournalPosted' | 'JournalVoided'
  payload     JSONB NOT NULL       -- full event snapshot
  metadata    JSONB                -- correlation_id, causation_id, user_id, etc.
  sequence    BIGINT autoincrement -- global ordering for replay
  occurred_at TIMESTAMPTZ NOT NULL
```

`PrismaJournalRepository` and `PrismaEventStore` write **only** to `journal_events`. They never touch the read-side tables.

An `idempotency_keys` table guards against duplicate Journal creation. Before appending a `JournalCreated` event the repository checks whether the idempotency key already exists; if it does, the write is a no-op and the existing journal is returned.

### Read side — projections

Tables `journals`, `entries`, and `balances` are materialized views of the event stream. They are **written exclusively by projections** (LEDGER-003) and never by the command side. The application reads from these tables for queries; it never derives state by re-reading `journal_events` at query time.

### Why the repository writes only to `journal_events` in this card

LEDGER-002 scopes only the write side. Populating `journals`, `entries`, and `balances` is the responsibility of the projection layer (LEDGER-003), which will subscribe to the event stream and update the read models asynchronously. Keeping the two sides separate in different cards enforces the architectural boundary and ensures that read models are never written by command-side code by accident.

## Key Technical Choices

### JSONB for event payload

The `payload` column stores the full event snapshot as JSONB rather than mapping each event field to a typed column. This allows the event schema to evolve (new fields, renamed fields) without destructive migrations. The trade-off is that queries filtering on payload fields are slower than queries on native columns; this is acceptable because the event store is append-only and is never queried directly by the application — projections do the heavy lifting.

### BigInt (cents) for monetary amounts

All monetary amounts are stored as `BIGINT` representing the smallest currency unit (cents for BRL/USD). `Decimal` and `float` types introduce rounding errors in arithmetic, which is unacceptable in financial software. R$ 1,99 is stored as `199`. Conversion to a human-readable string happens only in the presentation layer, never in the domain or persistence layers.

### Global sequence for event ordering

`journal_events.sequence` is a database-assigned `BIGINT` autoincrement. It provides a total order over all events across all journals, which is required for the projection layer to replay events deterministically and to resume from a known checkpoint via `EventStore.getAllSince(sequence)`.

## Alternatives Considered

### Single table storing both events and read model columns

Rejected. Mixing write-side facts with read-side denormalizations in a single table conflates the two models, making it impossible to re-project the read model without touching the source of truth.

### Storing Entry as a separate table on the write side

Rejected. An Entry is an immutable leg of a Journal and has no lifecycle independent of it. Serializing entries inside the `JournalCreated` payload JSONB keeps the write side append-only and avoids write amplification (one event insert vs. one event insert + N entry inserts with foreign key constraints).

### Decimal type for amounts

Rejected. IEEE 754 floating-point arithmetic is non-deterministic at the precision required for financial calculations. BigInt with an explicit unit (cents) is exact and requires no special handling at the ORM or database level.

## Consequences

### Positive

- The event store is the single source of truth. Any read model bug can be fixed by dropping and replaying.
- The write path is a pure `INSERT` — no row locking on balance columns, no `SELECT FOR UPDATE` contention under concurrent writes.
- Idempotency is enforced at the persistence layer, not at the caller, so duplicate requests are safe regardless of retry strategy.
- `getAllSince(sequence)` gives the projection layer a resumable cursor with no additional infrastructure.

### Negative

- Reads require a projection layer (LEDGER-003) before the application can query current journal state or balances. Until projections are live, the read-side tables are empty.
- Event schema evolution requires careful versioning. Existing `JournalCreated` rows cannot be migrated destructively; upcasting must be handled in the event mapper.
- The two-layer model adds operational surface area: the event store and the read model tables must both be backed up, and a replay mechanism must be maintained.
