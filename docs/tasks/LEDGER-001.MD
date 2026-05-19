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

### Acceptance criteria

**Domain entities modeled in pure TypeScript (no external dependencies):**

- [ ] `Account` — has an id, name, type (ASSET | LIABILITY | EQUITY | REVENUE |
      EXPENSE), currency, and status (ACTIVE | CLOSED)
- [ ] `Entry` — has two legs (debit + credit), a reference to a journal, a
      timestamp, and an idempotency key. Debit amount + credit amount must always
      equal zero.
- [ ] `Journal` — groups one or more entries into a single business operation.
      Has a description, metadata, and a status (PENDING | POSTED | VOIDED).
- [ ] `Balance` — a read model. Has an account reference, a currency, a
      calculated amount, and a `as_of` timestamp.
- [ ] `Money` — a value object. Has an amount (integer, in cents — never float)
      and a currency code (ISO 4217). Exposes add(), subtract(), equals() and
      guards against cross-currency arithmetic.

**Invariants explicitly enforced (throw domain errors, not HTTP errors):**

- [ ] An entry must have exactly two legs: one debit and one credit.
- [ ] The sum of all legs in an entry must be zero.
- [ ] A journal cannot be posted if any of its entries violate the above.
- [ ] A voided journal cannot be voided again.
- [ ] Money arithmetic is only valid between same-currency values.
- [ ] Account amounts are always stored as integers (cents), never floats.

**Domain events defined (types only, no infrastructure yet):**

- [ ] `AccountOpened`
- [ ] `AccountClosed`
- [ ] `JournalCreated`
- [ ] `EntryPosted`
- [ ] `JournalVoided`
- [ ] `BalanceSnapshotCreated`

**Tests covering all invariants:**

- [ ] Unit tests for each entity and value object using Vitest.
- [ ] At least one property-based test (fast-check) validating that the
      sum of all entry legs is always zero regardless of input.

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

- [ ] Todos os acceptance criteria acima atendidos
- [ ] Zero dependências externas no diretório `src/domain/`
      (sem NestJS, sem Prisma, sem nada — domínio puro)
- [ ] Todos os testes passando com cobertura > 90% nas classes de domínio
- [ ] ADR-001 escrito em `docs/adr/001-double-entry-event-sourcing.md`
      explicando por que event sourcing em vez de state-based ledger
- [ ] PR aberto com descrição linkando este card e o ADR
