# CQRS + Event Sourcing

**Contexto:** dúvidas sobre o papel de cada tabela no schema do LedgerCore e como o padrão funciona na prática.

---

## Pergunta

> Estou em dúvidas de como funciona o CQRS + Event Sourcing. As minhas tabelas estão sendo usadas em `journal_events` para armazenar os eventos que ocorreram, `idempotency_keys` salva apenas para garantir a idempotência das transações, `accounts` seriam as contas criadas, e `balances` seria a view materializada pelo serviço do Kafka ao longo do tempo. Mas para que seriam as tabelas de `journals` e `entries`?

---

## Event Sourcing

**Princípio:** o estado de um agregado não é salvo diretamente. Em vez disso, você salva a sequência de *eventos* que levaram àquele estado. O estado atual é sempre *derivado* ao reproduzir os eventos em ordem.

No caso do LedgerCore, quando um journal é criado e depois postado:

```
journal_events
─────────────────────────────────────────────────────
journalId │ eventType       │ payload                │ sequence
──────────┼─────────────────┼────────────────────────┼─────────
abc-123   │ JournalCreated  │ { entries, desc, ... } │ 1
abc-123   │ JournalPosted   │ { postedAt: ... }      │ 2
```

Para saber o estado atual do journal `abc-123`, você relê esses dois eventos e aplica as transformações — é exatamente o que o método `rehydrate()` em `PrismaJournalRepository` já faz.

**Por que isso é valioso?**
- Auditoria completa e gratuita — você sabe *o que* mudou e *quando*
- Pode reconstruir qualquer estado passado (point-in-time recovery)
- Pode corrigir bugs de projeção re-executando os eventos desde o início

---

## CQRS (Command Query Responsibility Segregation)

**Princípio:** o modelo que *escreve* (Command) e o modelo que *lê* (Query) são separados. Não existe um modelo único de dados que sirva para os dois lados.

```
                      ┌──────────────┐
  POST /journals ────▶│   Command    │──▶ journal_events  (write side)
                      │   Handler    │──▶ idempotency_keys
                      └──────────────┘

                      ┌──────────────┐
  GET /journals  ────▶│   Query      │◀── journals        (read side)
                      │   Handler    │◀── entries
                      └──────────────┘◀── balances
```

O write side nunca lê as tabelas de read side. O read side nunca escreve nas tabelas de write side.

---

## Por que existem `journals` e `entries` se já temos `journal_events`?

O problema prático com usar só `journal_events` para queries:

```sql
-- "Me dê todos os journals POSTED do account X nos últimos 30 dias"
-- Usando só journal_events:
SELECT payload
FROM journal_events
WHERE occurred_at > NOW() - INTERVAL '30 days'
-- Agora você precisaria:
-- 1. Parsear cada JSONB payload em memória
-- 2. Reconstruir o estado atual de cada journal (replay)
-- 3. Filtrar os que estão com status POSTED
-- 4. Filtrar os que têm entries do account X
-- Impossível fazer eficientemente com SQL
```

```sql
-- Usando as projeções journals + entries:
SELECT j.*, e.*
FROM journals j
JOIN entries e ON e.journal_id = j.id
WHERE j.status = 'POSTED'
  AND e.account_id = 'account-x'
  AND j.created_at > NOW() - INTERVAL '30 days'
-- Simples, indexável, eficiente
```

As tabelas `journals` e `entries` são **projeções** — representações desnormalizadas e otimizadas para leitura, construídas a partir dos eventos. Elas não são fonte da verdade; são um cache materializado derivado do event store.

Se um bug corromper `journals` ou `entries`, você pode simplesmente truncar as tabelas e re-executar todos os eventos desde `sequence = 0` para reconstruí-las. Isso não é possível se o banco relacional clássico for a sua fonte da verdade.

---

## O fluxo completo no LedgerCore

```
                                    ┌─────────────────────────────────────┐
                                    │           WRITE SIDE                │
  Command                           │                                     │
  POST /journals ──▶ JournalRepo ──▶│  journal_events (fonte da verdade)  │
                                    │  idempotency_keys (guard)           │
                                    └──────────────┬──────────────────────┘
                                                   │ evento publicado
                                                   ▼ (Kafka / polling por sequence)
                                    ┌─────────────────────────────────────┐
                                    │        PROJECTION SERVICE           │
                                    │           (LEDGER-003)              │
                                    │                                     │
                                    │  JournalCreated  ──▶ INSERT journals│
                                    │                  ──▶ INSERT entries │
                                    │  JournalPosted   ──▶ UPDATE journals│
                                    │                  ──▶ UPDATE balances│
                                    └──────────────┬──────────────────────┘
                                                   │ atualiza
                                                   ▼
                                    ┌─────────────────────────────────────┐
                                    │            READ SIDE                │
  Query                             │                                     │
  GET /journals ──────────────────▶│  journals   (estado atual)          │
  GET /accounts/:id/balance ──────▶│  entries    (movimentos por conta)  │
                                    │  balances   (saldo agregado)        │
                                    └─────────────────────────────────────┘
```

---

## Responsabilidade de cada tabela

| Tabela | Lado | Quem escreve | Para que serve |
|---|---|---|---|
| `journal_events` | Write | `PrismaJournalRepository` | Fonte da verdade — nunca deletar ou atualizar |
| `idempotency_keys` | Write | `PrismaJournalRepository` | Evitar duplicatas no command side |
| `accounts` | Shared | `PrismaAccountRepository` | Entidade de referência — existe antes dos journals |
| `journals` | Read | Projection (LEDGER-003) | Query de estado atual dos journals |
| `entries` | Read | Projection (LEDGER-003) | Query de movimentos por conta |
| `balances` | Read | Projection via Kafka | Saldo agregado por conta |

---

## O que significa "o Kafka atualiza o balance"

O serviço Kafka está fazendo o papel do **Projection Service (LEDGER-003)**. O fluxo é:

1. `PrismaJournalRepository.save()` insere em `journal_events`
2. Esse evento é publicado no Kafka (ou o serviço faz polling em `journal_events` usando `sequence` como cursor)
3. O consumer Kafka processa `JournalPosted` e atualiza `balances` somando/subtraindo os amounts das entries do payload

O que ainda falta implementar (LEDGER-003) é o mesmo consumer processar `JournalCreated` para popular `journals` e `entries`.

---

## Consistência eventual (Eventual Consistency)

Um ponto importante: ao separar write e read side, você abre mão de consistência imediata. Após um `POST /journals`, a projeção `journals` pode levar alguns milissegundos (ou segundos, dependendo da carga do Kafka) para refletir o novo estado.

Isso é **consistência eventual** — aceitável na maioria dos casos de ledger, onde a consulta de saldo não precisa ser transacional com o lançamento.

Se um caso de uso exigir leitura imediata após escrita, a alternativa é ler diretamente do event store (`journal_events`) e reconstruir o estado na memória — o que o `findById` já faz via `rehydrate()`.

---

## Ponto de atenção no schema atual

As colunas `posted_at` e `voided_at` na tabela `journals` estão definidas como não-anuláveis, mas o ADR-002 especifica que deveriam ser anuláveis (um journal `PENDING` ainda não tem essas datas):

```prisma
// Incorreto — impede inserção de journals PENDING
postedAt  DateTime   @map("posted_at")
voidedAt  DateTime   @map("voided_at")

// Correto — conforme ADR-002
postedAt  DateTime?  @map("posted_at")
voidedAt  DateTime?  @map("voided_at")
```

Isso precisa ser corrigido antes de implementar LEDGER-003, quando a projeção fará `INSERT INTO journals` para eventos `JournalCreated` com status `PENDING`.

---

## Referências internas

- `docs/adr/001-double-entry-event-sourcing.md`
- `docs/adr/002-persistence-layer-event-store-and-read-models.md`
- `src/infra/persistence/prisma-journal-repository.ts` — write side
- `prisma/schema.prisma` — definição completa do schema
