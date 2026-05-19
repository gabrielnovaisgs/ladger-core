## [LEDGER-001] Domain modeling — core concepts and invariants

**Type:** Design + Implementation  
**Estimate:** 3–5 days  
**Priority:** P0 — blocks everything else

---

### Context

Before writing any infrastructure code (database schemas, Kafka topics, K8s
manifests), we need to establish what the domain model _is_. This card covers
the conceptual design and its first TypeScript expression as pure domain objects
— no frameworks, no databases, no HTTP.

The goal is to answer: what are the entities, what are the rules that can never
be broken, and what events does the domain emit?

---

### Core concept change from initial design

The original design modeled `Entry` as a pair (one debit leg + one credit leg). 
This is too restrictive. Real financial operations are often *compound*: a single 
business event may debit one account and credit multiple accounts (or vice versa), 
as long as the total sum is zero.

Example — marketplace payment split of R$ 100:

  Debit:  Buyer account            R$ 100.00
  Credit: Seller account           R$  93.00
  Credit: Platform fee account     R$   7.00
  ──────────────────────────────────────────
  Sum:                             R$   0.00 ✓

This is one Journal with three legs — not two separate Journals.

The revised model reflects this: a `Journal` is the aggregate that owns N legs 
(`JournalLine`) and enforces the zero-sum invariant across all of them.
---

### Acceptance criteria

**Domain entities modeled in pure TypeScript (no external dependencies):**

- [x] `Account` — has an id, name, type (ASSET | LIABILITY | EQUITY | REVENUE | 
      EXPENSE), currency, and status (ACTIVE | CLOSED).

- [x] `Entry` — a single leg of a journal entry. Has:
      - a reference to an Account
      - a direction (DEBIT | CREDIT)
      - a Money value object (amount + currency)
      - a position index (ordering within the journal)
      A Entry is immutable once created — it has no behavior of its own.
      It is always owned by a Journal; it cannot exist in isolation.

- [x] `Journal` — the aggregate root. Groups two or more Entries into a 
      single business operation. Has:
      - a unique id
      - a list of Entries (minimum 2, no upper limit)
      - a description and an optional metadata map
      - an idempotency key (prevents duplicate journals on retry)
      - a status (PENDING | POSTED | VOIDED)
      - createdAt and postedAt timestamps
      Enforces all invariants (see below) before transitioning to POSTED.

- [x] `Balance` — a read model (not an aggregate). Has:
      - a reference to an Account
      - a currency code (ISO 4217)
      - a calculated amount in cents (derived from posted JournalLines)
      - an `asOf` timestamp
      Balance is never written directly — it is always derived from the 
      event stream.

- [x] `Money` — a value object. Has an amount (integer, in cents — never float)
      and a currency code (ISO 4217). Exposes add(), subtract(), equals() and
      guards against cross-currency arithmetic.


**Invariants explicitly enforced (throw domain errors, not HTTP errors):**

- [x] A Journal must have at least two JournalLines.
- [x] A Journal must have at least one DEBIT leg and one CREDIT leg.
- [x] The sum of all DEBIT amounts must equal the sum of all CREDIT amounts.
      Equivalently: the algebraic sum of all legs (debits positive, credits 
      negative) must be exactly zero. No floating point — integer cents only.
- [x] All JournalLines within a Journal must share the same currency.
      Cross-currency journals are out of scope for this card.
- [x] A Journal in POSTED status cannot be posted again.
- [x] A Journal in VOIDED status cannot be voided again.
- [x] A Journal in VOIDED status cannot be posted.
- [x] A PENDING Journal cannot have a postedAt timestamp.
- [x] Money arithmetic is only valid between same-currency values.
- [x] Account amounts are always stored as integers (cents), never floats.

---

**Domain events defined (types only — no infrastructure yet):**

- [x] `AccountOpened`        { accountId, name, type, currency, openedAt }
- [x] `AccountClosed`        { accountId, closedAt, reason? }
- [x] `JournalCreated`       { journalId, lines, description, metadata, 
                               idempotencyKey, createdAt }
- [x] `JournalPosted`        { journalId, postedAt }
- [x] `JournalVoided`        { journalId, voidedAt, reason }
- [x] `BalanceSnapshotCreated` { accountId, currency, amount, asOf }

**Tests covering all invariants:**

- [x] Unit tests for each entity and value object using Vitest.
- [x] Explicit test cases for compound entries (1 debit : N credits, 
      N debits : 1 credit, N debits : M credits).
- [x] Explicit test cases for each invariant violation — each must throw 
      the correct domain error with a meaningful message.
- [x] At least one property-based test (fast-check) asserting that any 
      combination of JournalLines accepted by the domain always sums to zero.
- [x] At least one property-based test asserting that Money arithmetic 
      never produces fractional cents regardless of input.
---

### Out of scope for this card

- Database schemas (next card)
- HTTP API (later)
- Kafka integration (later)
- Persistence of any kind (this card is pure in-memory domain logic)

---

### Suggested folder structure

```
src/
└── domain/
    ├── model/
    │   ├── account.ts
    │   ├── entry.ts
    │   ├── journal.ts
    │   ├── balance.ts
    │   └── money.ts
    ├── events/
    │   └── index.ts
    ├── errors/
    │   └── domain-errors.ts
    └── __tests__/
        ├── account.spec.ts
        ├── entry.spec.ts
        ├── journal.spec.ts
        ├── money.spec.ts
        └── invariants.property.spec.ts
```

---

### References

- Martin Fowler — Patterns of Enterprise Application Architecture (Money pattern,
  p. 488; Event Sourcing, p. 112)
- Eric Evans — Domain-Driven Design (Value Objects, Aggregates, Domain Events)
- Vaughn Vernon — Implementing Domain-Driven Design (Aggregates, capítulo 10)
- Formance Ledger (Go, open-source) — referência de implementação real:
  github.com/formancehq/ledger

---

### Definition of done

- [x] Todos os acceptance criteria acima atendidos
- [x] Zero dependências externas no diretório `src/domain/`
      (sem NestJS, sem Prisma, sem nada — domínio puro)
- [x] Todos os testes passando com cobertura > 90% nas classes de domínio
- [x] ADR-001 escrito em `docs/adr/001-double-entry-event-sourcing.md`
      explicando por que event sourcing em vez de state-based ledger
- [ ] PR aberto com descrição linkando este card e o ADR
