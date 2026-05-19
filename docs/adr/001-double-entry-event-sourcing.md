# ADR-001: Double-Entry Bookkeeping with Event Sourcing Architecture
## Status
Proposed (May 2026)

## Context
Every financial platform requires absolute consistency, mathematical accuracy, and a bulletproof audit trail. The core business requirement for LedgerCore is to support multi-tenant, multi-currency double-entry bookkeeping where the algebraic sum of all transactions within an operation (Journal) must strictly equal zero.

Traditional ledger designs often rely on State-Based Ledger tables where account balances are directly mutated via UPDATE statements, and transaction histories are kept in a separate audit or log table.

While simpler to implement initially, state-based models introduce critical challenges in high-scale financial distributed systems:

Race Conditions & Locking: Concurrent updates to the same account balance column require aggressive database row locking (SELECT FOR UPDATE), creating massive performance bottlenecks.

Audit Discrepancies: If a bug occurs or an engineer manually alters a balance, the history and the current state drift apart, making forensic auditing nearly impossible.

Point-in-Time Reconstruction: Business requirements demand knowing account balances at any precise timestamp in the past (asOf), which is highly inefficient to compute via snapshot-and-delta audit tables.

## Decision
We will implement LedgerCore using an Immutable Event-Sourced Architecture combined with Double-Entry Bookkeeping.

The system will not store the current state of account balances as a primary source of truth. Instead, the ultimate source of truth will be an append-only stream of cryptographic-like immutable records (Journal entries and their structural legs).

### Key technical design choices:

Aggregates and Value Objects: Journal acts as the Aggregate Root managing immutable internal Entry lines (legs). Account and Journal boundaries are segregated by Identity Value Objects (AccountId, JournalId).

Zero-Sum Invariant: Imbalance validation happens in memory within the domain boundary before transition states are finalized (e.g., Journal.post()).

Derivation of State (Balance): Balance is treated purely as a Read Model (Projection) calculated by filtering and aggregating historical Entry lines up to a specific target timestamp (asOf).

## Alternatives Considered
### Option 1: State-Based Ledger (CRUD-style)

Description: Maintain an accounts table with a balance column, and an accounting_entries table for transaction logs. Wrap operations in ACID database transactions.

Why it was rejected: Rejects the core value proposition of an advanced ledger. High currency contention under load (e.g., thousands of simultaneous platform fee credits to a single corporate wallet) causes transaction timeouts or severe lock queues.

### Option 2: Command-Sourced Ledger

Description: Persist incoming payload intents (Commands) and process them sequentially via a distributed actor network or single-threaded event loop.

Why it was rejected: Introduces unnecessary runtime complexity. Commands represent intent and can fail validation; Event Sourcing stores facts that have already occurred, which makes ledger replication and backup mathematically deterministic.

## Consequences
### Positive (Benefits)
Perfect Auditability: Every balance drift or change is mathematically provable by replaying the event stream from day zero. Deletes or updates are architecturally impossible.

Elimination of Balance Lock Contention: Writing a new transaction is a pure INSERT operation into the event store. No row-level UPDATE locking is required on individual accounts during command processing.

Time Travel Queries: Generating structural snapshots for compliance and reporting at any given asOf date becomes native to the data model.

CQRS Readiness: Paves the way for lightning-fast reads by projecting current balances asynchronously to a cache layer (Redis/PostgreSQL read replicas) without impacting transaction writing speed.

### Negative (Trade-offs / Risks)
Query Side Complexity: Obtaining the current balance requires reading and aggregating data rows. This must be mitigated in subsequent cards using materialized views, aggressive caching, or point-in-time snapshot tables.

Eventual Consistency: If balance projections are updated asynchronously via message streams (Kafka), read-after-write consistency challenges will arise in the UI, requiring transactional outbox patterns or read-heavy routing.

Event Versioning: As business rules evolve over years, schemas for events like JournalCreated cannot change destructively. We must support structural event upcasting or lazy migration strategies.