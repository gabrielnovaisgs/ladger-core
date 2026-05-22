# LedgerCore Backlog

## Status legend
- ✅ Concluído
- 🔄 Em andamento
- ⬜ Não iniciado

## Objetivo final do projeto

LedgerCore é um ledger financeiro event-sourced, developer-first, publicado como
pacote npm open-source. Ele fornece os blocos fundamentais para sistemas
financeiros que exigem auditabilidade, consistência e double-entry bookkeeping —
sem a complexidade de uma suíte contábil completa.

O projeto serve como fundação para os projetos subsequentes (AnomalyStream e
OrchestrationEngine) e como demonstração pública de competências de senior
backend e tech lead no mercado fintech brasileiro.

Ao final, o LedgerCore deve ser:
- Publicado no npm com API pública estável e documentada
- Executável como serviço standalone via Docker/Kubernetes
- Observável (OpenTelemetry, Prometheus, Grafana)
- Testado com cobertura > 90% no domínio e testes de integração reais
- Documentado com ADRs, diagramas C4 e runbooks operacionais
- Capaz de processar journals com baixa latência e garantias de consistência

---

## Tasks

| ID | Título | Status | Card |
|---|---|---|---|
| LEDGER-001 | Domain modeling: core concepts and invariants | ✅ | [card](LEDGER-001.MD) |
| LEDGER-002 | Persistence layer: event store and read models | ✅ | [card](LADGER-002.md) |
| LEDGER-003 | Projection: building Balance from the event stream | ✅ | — |
| LEDGER-004 | Redis cache layer for balance reads | ⬜ | — |
| LEDGER-005 | HTTP API: journals and accounts endpoints | ⬜ | — |
| LEDGER-006 | Kafka integration: KafkaEventSource and domain event publishing | ⬜ | — |
| LEDGER-007 | Snapshot strategy for projection performance | ⬜ | — |
| LEDGER-008 | Multi-currency journal support | ⬜ | — |
| LEDGER-009 | Observability: OpenTelemetry, Prometheus and Grafana | ⬜ | — |
| LEDGER-010 | Kubernetes manifests and Helm chart | ⬜ | — |
| LEDGER-011 | Load testing and performance benchmarks | ⬜ | — |
| LEDGER-012 | Public API design and npm package preparation | ⬜ | — |
| LEDGER-013 | Documentation: README, ADR index, C4 diagrams and runbooks | ⬜ | — |

---

## Task summaries (for agent context)

### ✅ LEDGER-001 — Domain modeling: core concepts and invariants
Modelagem do domínio puro em TypeScript sem dependências externas.
Entidades: Journal (agregado raiz), Entry (leg imutável), Balance (read model),
Money (value object com integer cents), Account.
Invariantes: zero-sum, mínimo dois legs, pelo menos um DEBIT e um CREDIT,
proibição de float para valores monetários.
Eventos de domínio definidos como tipos: JournalCreated, JournalPosted,
JournalVoided, AccountOpened, AccountClosed, BalanceSnapshotCreated.
Testes unitários e property-based com fast-check.

### ✅ LEDGER-002 — Persistence layer: event store and read models
Schema PostgreSQL via Prisma: tabelas journal_events (event store, append-only),
journals, entries, balances, accounts, idempotency_keys.
Repositórios com interfaces no domínio e implementações Prisma em infra:
PrismaJournalRepository, PrismaAccountRepository, PrismaEventStore.
Mappers separados por entidade. Idempotência via idempotency_keys.
Testes de integração com Testcontainers.
Decisão: BigInt para amounts em toda a cadeia, nunca float.

### ✅ LEDGER-003 — Projection: building Balance from the event stream
Projection que lê journal_events e mantém o read model atualizado.
Interface EventSource como ponto de extensão (PollingEventSource agora,
KafkaEventSource no LEDGER-006).
Componentes: BalanceProjection, ProjectionRunner (loop de polling 500ms),
ProjectionCheckpoint (tabela no banco), PollingEventSource, BalanceQuery.
Atomicidade garantida: checkpoint e read model atualizados na mesma transaction.
Optimistic locking em balances via coluna version.
Replay completo via BalanceProjection.replay().

### ⬜ LEDGER-004 — Redis cache layer for balance reads
Adicionar Redis como cache de leitura para getBalance.
A BalanceQuery atual consulta PostgreSQL a cada chamada. Com Redis, o balance
é servido do cache e invalidado/atualizado a cada JournalPosted ou JournalVoided.
Deve implementar cache-aside pattern: lê do cache, se miss lê do banco e popula
o cache. A projection atualiza o cache após atualizar o banco.
Introduzir RedisClient wrapper, TTL configurável, e estratégia de invalidação.
Testes devem cobrir: cache hit, cache miss, invalidação após journal postado.

### ⬜ LEDGER-005 — HTTP API: journals and accounts endpoints
Primeira API HTTP do projeto usando Fastify.
Endpoints mínimos:
  POST   /accounts           → criar conta
  GET    /accounts/:id       → buscar conta
  POST   /journals           → criar e postar journal (idempotente)
  GET    /journals/:id       → buscar journal com entries
  GET    /accounts/:id/balance → saldo atual (usa BalanceQuery + Redis)
  POST   /journals/:id/void  → estornar journal
Validação de input com Zod. Error handling centralizado com mapeamento de
domain errors para HTTP status codes. OpenAPI spec gerada automaticamente.
Testes de integração end-to-end com Testcontainers (banco + Redis + HTTP).

### ⬜ LEDGER-006 — Kafka integration: KafkaEventSource and domain event publishing
Dois objetivos neste card:
1. Implementar KafkaEventSource substituindo PollingEventSource na projection
   (troca cirúrgica via interface EventSource definida no LEDGER-003).
2. Publicar eventos de domínio em tópicos Kafka para consumidores externos.
Tópicos: ledgercore.journal.events, ledgercore.journal.published.
Outbox pattern para garantir que eventos são publicados mesmo em caso de falha.
Testes com Testcontainers Kafka.

### ⬜ LEDGER-007 — Snapshot strategy for projection performance
Snapshots periódicos a cada N eventos processados.
Em um replay, a projection parte do snapshot mais recente em vez do evento 0.
Nova tabela balance_snapshots. Configurável via SNAPSHOT_INTERVAL_EVENTS.

### ⬜ LEDGER-008 — Multi-currency journal support
Remove a restrição de moeda única por journal.
Requer: exchange rate service (interface + mock), conversão na camada de domínio,
atualização dos invariantes, nova coluna base_currency em journals.
Depende do LEDGER-001 e LEDGER-005.

### ⬜ LEDGER-009 — Observability: OpenTelemetry, Prometheus and Grafana
Traces, metrics e dashboards completos.
Health checks: /health/live e /health/ready.

### ⬜ LEDGER-010 — Kubernetes manifests and Helm chart
Helm chart, manifestos K8s, docker-compose.prod.yml, Terraform module AWS.

### ⬜ LEDGER-011 — Load testing and performance benchmarks
k6 para HTTP load testing. Throughput, latência P50/P95/P99, projection lag.

### ⬜ LEDGER-012 — Public API design and npm package preparation
API pública, dois entrypoints (ledgercore/core e ledgercore/server), tsup build,
publicação no npm com provenance.

### ⬜ LEDGER-013 — Documentation: README, ADR index, C4 diagrams and runbooks
README completo, diagramas C4, ADR index, runbooks operacionais, CONTRIBUTING.md.
