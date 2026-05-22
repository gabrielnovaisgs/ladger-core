## [LEDGER-003] Projection — building Balance from the event stream

**Type:** Implementation  
**Estimate:** 3–4 days  
**Priority:** P0 — blocks LEDGER-004 (Redis cache) e LEDGER-005 (HTTP API)

---

### Context

LEDGER-002 estabeleceu o event store: cada Journal postado gera um row 
imutável em `journal_events` com o payload completo (incluindo todas as 
Entry lines). O read model (`journals`, `entries`, `balances`) existe no 
schema mas ainda não é populado por nada.

Este card implementa a **projection**: o mecanismo que lê eventos do 
event store e mantém o read model atualizado de forma incremental.

A projection responde a duas perguntas:
- "Qual o saldo atual da conta X?" → tabela `balances`
- "Quais journals afetaram a conta X?" → tabelas `journals` + `entries`

### Como a projection funciona

A projection é um processo que consome eventos em ordem de `sequence` 
e aplica transformações nas tabelas de leitura. Cada evento tem um 
handler específico:

  JournalCreated  → insere em `journals` (status PENDING) + `entries`
  JournalPosted   → atualiza `journals.status` + atualiza `balances`
  JournalVoided   → atualiza `journals.status` + reverte `balances`

O ponto crítico é o `JournalPosted`: é ele que move dinheiro. 
Ao processar esse evento, a projection aplica o delta de cada Entry 
no saldo da conta correspondente:

  DEBIT  → balance.amount += entry.amount
  CREDIT → balance.amount -= entry.amount

Exemplo com o split do LEDGER-001:

  JournalPosted contém 3 Entry lines:
    DEBIT  Buyer account    R$ 100,00  → balance -10000 cents
    CREDIT Seller account   R$  93,00  → balance +9300 cents
    CREDIT Fee account      R$   7,00  → balance +700 cents

  Resultado: soma algébrica = 0. Balances atualizados atomicamente.

### Dois modos de operação

A projection precisa funcionar em dois modos:

**Modo incremental (caminho feliz):**
Processa novos eventos conforme chegam, um por vez, mantendo um 
checkpoint do último `sequence` processado.

**Modo replay (recuperação):**
Re-processa todos os eventos desde `sequence = 0` (ou desde um 
snapshot) para reconstruir o read model do zero. Necessário quando:
- Um bug na projection corrompeu os dados
- Uma nova projection é adicionada
- O banco de read model é perdido

---

### Acceptance criteria

**`ProjectionCheckpoint` — controle de posição:**

- [ ] Nova tabela `projection_checkpoints` via migration:
```sql
      projection_checkpoints
        projection_name  TEXT PRIMARY KEY
        last_sequence    BIGINT NOT NULL DEFAULT 0
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
```
- [ ] A projection salva o `last_sequence` processado ao final de cada 
      batch. Em caso de restart, retoma a partir do checkpoint.

**`BalanceProjection` — classe principal:**

- [ ] Localização: `src/infra/projection/balance-projection.ts`
- [ ] Método `run(batchSize: number): Promise<number>` — processa até 
      `batchSize` eventos a partir do último checkpoint. Retorna o número 
      de eventos processados. Retorna 0 quando não há eventos novos.
- [ ] Método `replay(): Promise<void>` — reseta o checkpoint para 0 e 
      re-processa todos os eventos. Trunca `journals`, `entries` e 
      `balances` antes de iniciar.
- [ ] Handlers para cada tipo de evento:
      - `handleJournalCreated(event)` → upsert em `journals` (PENDING) 
        + insert em `entries`
      - `handleJournalPosted(event)` → update `journals.status` + 
        update `journals.posted_at` + aplica delta em `balances`
      - `handleJournalVoided(event)` → update `journals.status` + 
        update `journals.voided_at` + reverte delta em `balances`
      - Eventos desconhecidos → loga warning, não lança exceção 
        (forward compatibility)

**Atomicidade — regra crítica:**

- [ ] Cada evento é processado em uma única transaction Prisma.
      A transaction inclui: atualização do read model + atualização 
      do checkpoint. Se qualquer parte falhar, tudo reverte.
      Nunca atualizar o checkpoint sem atualizar o read model, 
      e vice-versa.

**Atualização de `balances` com optimistic locking:**

- [ ] `balances` tem coluna `version BIGINT`. A cada update:
```sql
      UPDATE balances
      SET amount = amount + $delta,
          version = version + 1,
          updated_at = now()
      WHERE account_id = $accountId
        AND currency = $currency
        AND version = $expectedVersion
```
      Se 0 rows afetadas → lança `OptimisticLockException`.
- [ ] Se a conta ainda não tem balance, fazer upsert com amount inicial 0.

**`ProjectionRunner` — loop de polling:**

- [ ] Localização: `src/infra/projection/projection-runner.ts`
- [ ] Loop que chama `BalanceProjection.run(batchSize)` em intervalo 
      configurável (default: 500ms).
- [ ] Se `run()` retornar 0 (sem eventos novos), aguarda o intervalo 
      antes de tentar novamente.
- [ ] Se `run()` retornar > 0, executa novamente imediatamente 
      (pode haver mais eventos no batch seguinte).
- [ ] Graceful shutdown: para o loop ao receber SIGTERM/SIGINT sem 
      interromper um batch em andamento.

**`BalanceQuery` — leitura do read model:**

- [ ] Localização: `src/infra/projection/balance-query.ts`
- [ ] Interface no domínio: `src/domain/repository/balance-query.ts`
```typescript
      interface BalanceQuery {
        getBalance(
          accountId: AccountId, 
          currency: Currency
        ): Promise<Balance | null>
        
        getBalances(accountId: AccountId): Promise<Balance[]>
      }
```
- [ ] Implementação lê diretamente da tabela `balances`.
- [ ] Retorna `Balance.create(...)` com os dados do banco — nunca 
      retorna o modelo Prisma diretamente para fora da camada de infra.

**Testes:**

- [ ] Testes de integração com Testcontainers (mesmo setup do LEDGER-002).
- [ ] Cenário: Journal criado e postado → balance atualizado corretamente.
- [ ] Cenário: compound entry (1 debit : 2 credits) → todos os balances 
      atualizados corretamente na mesma transaction.
- [ ] Cenário: Journal voided → balance revertido ao estado anterior.
- [ ] Cenário: replay completo → balances idênticos aos do modo incremental.
- [ ] Cenário: dois eventos processados sequencialmente → checkpoint 
      avança corretamente.
- [ ] Cenário: falha no meio da transaction → checkpoint não avança, 
      read model não é corrompido.
- [ ] Cenário: `getBalance` em conta sem movimentação → retorna null.
- [ ] Cenário: `getBalances` em conta com múltiplas currencies → retorna 
      um Balance por currency.

---

### Decisão técnica: polling vs event-driven

A projection usa polling (ProjectionRunner consultando `journal_events` 
em intervalos) em vez de Kafka ou PostgreSQL LISTEN/NOTIFY. Razões:

1. Kafka ainda não está no stack neste card — entra no LEDGER-006.
2. Polling sobre `journal_events` ordenado por `sequence` é simples, 
   determinístico e facilmente replayável.
3. Para o volume de um portfólio, latência de 500ms é aceitável.

O trade-off é latência eventual no read model (até 500ms). Quando Kafka 
entrar (LEDGER-006), o ProjectionRunner pode ser substituído por um 
consumer Kafka sem mudar a BalanceProjection em si — a interface 
permanece a mesma.

Documentar isso no ADR-003.

---

### Out of scope para este card

- Cache Redis para `getBalance` (LEDGER-004)
- HTTP API expondo balances (LEDGER-005)
- Kafka como trigger da projection (LEDGER-006)
- Snapshots periódicos para otimizar replay (LEDGER-007)
- Multi-currency journals (LEDGER-008)

---

### Suggested folder structure

src/
└── infra/
    └── projection/
        ├── balance-projection.ts
        ├── balance-query.ts
        ├── projection-runner.ts
        └── __tests__/
            ├── balance-projection.spec.ts
            └── balance-query.spec.ts

prisma/
└── migrations/
    └── 20260522000000_add_projection_checkpoints/
        └── migration.sql

docs/
└── adr/
    └── 003-projection-polling-vs-event-driven.md

---

### Definition of done

- [ ] Todos os acceptance criteria acima atendidos
- [ ] `BalanceProjection.replay()` produz resultado idêntico ao 
      modo incremental para o mesmo conjunto de eventos
- [ ] Nenhuma query de leitura toca em `journal_events` diretamente 
      — apenas a projection lê o event store
- [ ] `BalanceQuery` nunca expõe modelos Prisma fora da camada de infra
- [ ] Testes de integração passando com Testcontainers
- [ ] ADR-003 escrito documentando a decisão polling vs event-driven 
      e o plano de migração para Kafka no LEDGER-006
- [ ] PR aberto linkando este card e o ADR-003