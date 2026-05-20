## [LEDGER-002] Persistence layer — event store and read models

**Type:** Implementation  
**Estimate:** 3–5 days  
**Priority:** P0 — blocks LEDGER-003 (projections)

---

### Context

LEDGER-001 estabeleceu o domínio puro: Journal como agregado raiz, Entry como 
leg imutável, Money como value object, invariantes garantidas em memória.

Este card adiciona a camada de persistência. O objetivo é mapear o modelo de 
domínio para o PostgreSQL via Prisma, respeitando duas decisões arquiteturais 
centrais do LedgerCore:

1. **Event sourcing**: a fonte da verdade é o event store (tabela `journal_events`). 
   O estado atual de um Journal é sempre derivado da sequência de eventos, nunca 
   atualizado in-place.

2. **CQRS**: write model e read model são separados. O write model persiste eventos. 
   O read model (balances, journal views) é atualizado por projections (LEDGER-003) 
   e nunca escrito diretamente pela aplicação.

---

### Schema design

#### Write side — event store

```sql
-- Cada evento de domínio é uma linha imutável.
-- Nunca há UPDATE ou DELETE nesta tabela.
journal_events
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid()
  journal_id       UUID NOT NULL
  event_type       TEXT NOT NULL        -- 'JournalCreated' | 'JournalPosted' | 'JournalVoided'
  payload          JSONB NOT NULL       -- snapshot completo do evento
  metadata         JSONB                -- correlation_id, causation_id, user_id, etc.
  sequence         BIGINT NOT NULL      -- posição global do evento (para replay ordenado)
  occurred_at      TIMESTAMPTZ NOT NULL DEFAULT now()

  UNIQUE (journal_id, sequence)
```

```sql
-- Idempotency keys: garante que o mesmo Journal não seja criado duas vezes.
-- TTL gerenciado pela aplicação (ex: 24h para PIX, 7 dias para boleto).
idempotency_keys
  key              TEXT PRIMARY KEY
  journal_id       UUID NOT NULL
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
  expires_at       TIMESTAMPTZ NOT NULL
```

#### Read side — projeções (escritas pelo LEDGER-003, definidas aqui)

```sql
-- Visão materializada de cada Journal para queries de leitura.
-- Atualizada pela projection, nunca pelo command side.
journals
  id               UUID PRIMARY KEY
  description      TEXT NOT NULL
  status           TEXT NOT NULL        -- 'PENDING' | 'POSTED' | 'VOIDED'
  idempotency_key  TEXT NOT NULL UNIQUE
  metadata         JSONB
  created_at       TIMESTAMPTZ NOT NULL
  posted_at        TIMESTAMPTZ
  voided_at        TIMESTAMPTZ

entries
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid()
  journal_id       UUID NOT NULL REFERENCES journals(id)
  account_id       UUID NOT NULL REFERENCES accounts(id)
  direction        TEXT NOT NULL        -- 'DEBIT' | 'CREDIT'
  amount           BIGINT NOT NULL      -- cents, sempre positivo
  currency         CHAR(3) NOT NULL     -- ISO 4217
  position         INT NOT NULL         -- ordering dentro do journal

  CONSTRAINT entries_amount_positive CHECK (amount > 0)
```

```sql
-- Saldo atual de cada conta. 
-- Atualizado incrementalmente pela projection a cada JournalPosted.
balances
  account_id       UUID NOT NULL REFERENCES accounts(id)
  currency         CHAR(3) NOT NULL
  amount           BIGINT NOT NULL DEFAULT 0   -- cents, pode ser negativo
  version          BIGINT NOT NULL DEFAULT 0   -- optimistic locking
  updated_at       TIMESTAMPTZ NOT NULL

  PRIMARY KEY (account_id, currency)
```

```sql
-- Accounts: definidas aqui, usadas como referência pelo ledger.
accounts
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid()
  name             TEXT NOT NULL
  type             TEXT NOT NULL   -- 'ASSET'|'LIABILITY'|'EQUITY'|'REVENUE'|'EXPENSE'
  currency         CHAR(3) NOT NULL
  status           TEXT NOT NULL DEFAULT 'ACTIVE'
  metadata         JSONB
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
  closed_at        TIMESTAMPTZ
```

---

### Acceptance criteria

**Prisma schema:**

- [x] Todas as tabelas acima definidas em `prisma/schema.prisma` com os 
      tipos corretos (BigInt para amounts, Json para JSONB, etc.)
- [x] `journal_events.sequence` configurado com autoincrement global 
      (usar `BigInt @default(autoincrement())`)
- [ ] Constraints CHECK do Prisma onde suportado; os demais via migration SQL raw
- [x] Migration inicial gerada e aplicável com `prisma migrate dev`


**Repositórios (interfaces no domínio, implementação em infra):**

- [x] `JournalRepository` — interface em `src/domain/`:
```typescript
      interface JournalRepository {
        save(journal: Journal): Promise<void>
        findById(id: JournalId): Promise<Journal | null>
        findByIdempotencyKey(key: string): Promise<Journal | null>
      }
```

- [x] `AccountRepository` — interface em `src/domain/`:
```typescript
      interface AccountRepository {
        save(account: Account): Promise<void>
        findById(id: AccountId): Promise<Account | null>
      }
```

- [x] `EventStore` — interface em `src/domain/`:
```typescript
      interface EventStore {
        append(journalId: JournalId, events: DomainEvent[]): Promise<void>
        getEvents(journalId: JournalId): Promise<DomainEvent[]>
        getAllSince(sequence: bigint): Promise<DomainEvent[]>
      }
```

- [ ] Implementações Prisma em `src/infra/persistence/`:
      - `PrismaJournalRepository`
      - `PrismaAccountRepository`
      - `PrismaEventStore`

**Mapeamento domínio → persistência:**

- [ ] `Journal` (domínio) ↔ `journal_events` (event store) + `journals` 
      (read model) — o repositório persiste o evento; a projeção escreve 
      o read model (LEDGER-003). Por ora, o repositório escreve apenas 
      em `journal_events`.
- [ ] `Entry` (domínio) é serializada dentro do payload JSONB do evento 
      `JournalCreated` — não tem tabela própria no write side.
- [ ] `Money.amount` (integer em cents no domínio) → `BIGINT` no banco. 
      Nenhuma conversão de float em nenhum ponto da cadeia.
- [ ] `JournalId`, `AccountId` (value objects no domínio) → `UUID` no banco.

**Idempotência:**

- [ ] `PrismaJournalRepository.save()` verifica `idempotency_keys` antes 
      de persistir. Se a key já existe, retorna o Journal existente sem 
      criar duplicata. Usar `upsert` ou transaction com `SELECT FOR UPDATE`.
- [ ] `expires_at` da idempotency key configurável via parâmetro 
      (default: 24 horas).

**Testes:**

- [ ] Testes de integração usando banco PostgreSQL real via 
      `docker-compose.test.yml` (sem mocks de banco).
- [ ] Cada repositório tem testes cobrindo: save, findById, 
      idempotência (salvar duas vezes com mesma key retorna o mesmo Journal), 
      not found (retorna null, não lança exceção).
- [ ] Tear down limpa as tabelas entre cada teste 
      (`prisma.$executeRaw('TRUNCATE ...')`).

---

### Decisões técnicas a documentar

**Por que event store separado do read model:**
A tabela `journal_events` é append-only e imutável — é a fonte da verdade. 
As tabelas `journals`, `entries` e `balances` são projeções derivadas. 
Isso garante que qualquer bug em uma projeção pode ser corrigido 
re-executando os eventos desde o início.

**Por que JSONB para o payload do evento:**
Flexibilidade para evolução do schema de eventos sem migrations destrutivas. 
O trade-off é que queries dentro do payload são mais lentas — aceitável 
porque o event store é append-only e raramente consultado diretamente 
(projeções fazem o trabalho pesado).

**Por que BigInt e não Decimal para amounts:**
Decimal/float introduz erros de arredondamento em aritmética financeira. 
BigInt (cents) garante aritmética exata. R$ 1,99 = 199 cents. A conversão 
para exibição (199 → "R$ 1,99") acontece na camada de apresentação, 
nunca no domínio ou persistência.

---

### Out of scope para este card

- Projection que popula `journals`, `entries` e `balances` (LEDGER-003)
- Queries de leitura de balance (LEDGER-003)
- Redis para cache de balance (LEDGER-004)
- HTTP API (LEDGER-005)

---

### Suggested folder structure
```
src/
└── infra/
    └── persistence/
        ├── prisma/
        │   └── schema.prisma
        ├── prisma-journal-repository.ts
        ├── prisma-account-repository.ts
        ├── prisma-event-store.ts
        └── __tests__/
            ├── prisma-journal-repository.spec.ts
            ├── prisma-account-repository.spec.ts
            └── prisma-event-store.spec.ts

prisma/
├── schema.prisma
└── migrations/
    └── 0001_initial_schema/
        └── migration.sql
```
infra/dev/docker-compose.test.yml   ← PostgreSQL isolado para testes de integração

---

### Definition of done

- [ ] Todos os acceptance criteria acima atendidos
- [ ] `prisma migrate dev` roda sem erros em ambiente limpo
- [ ] Testes de integração passando com banco real
- [ ] Zero conversões float/Decimal em qualquer ponto da cadeia de amounts
- [ ] ADR-002 escrito em `docs/adr/002-persistence-layer-event-store-and-read-models.md`
      explicando a separação entre event store (write) e read models,
      e por que o repositório escreve apenas em `journal_events` neste card
- [ ] PR aberto com descrição linkando este card e o ADR-002