# LedgerCore

A developer-first, event-sourced financial ledger engine for Node.js/TypeScript.

LedgerCore provides the foundational building blocks for financial systems that
require auditability, consistency, and double-entry bookkeeping — without the
complexity of a full accounting suite.

## The problem

Every fintech, marketplace, or SaaS that moves money eventually needs a ledger.
Most teams either bolt on a simple balance column to their database (and regret it
when they need to audit a discrepancy) or buy an expensive accounting platform
that's overkill for their needs.

LedgerCore sits in the middle: a precise, auditable, developer-friendly ledger
engine you can embed in your system or run as a standalone service.

## What it does

- **Double-entry bookkeeping** — every transaction debits one account and credits
  another. The books always balance.
- **Event-sourced** — the ledger never updates or deletes records. Every state is
  derived from an immutable sequence of events, giving you a complete audit trail
  by design.
- **Multi-currency and multi-tenant** — built for products that serve multiple
  clients or operate across currencies from day one.
- **Idempotent by default** — safe to retry without creating duplicate entries.
- **Observable** — structured logs, OpenTelemetry traces, and Prometheus metrics
  out of the box.

## Use cases

| Domain      | Example                                             |
| ----------- | --------------------------------------------------- |
| Fintech     | Payment settlement, PIX processing, escrow accounts |
| Marketplace | Seller splits, commission tracking, buyer wallets   |
| SaaS        | Usage-based billing, credit balances, refunds       |
| Loyalty     | Points issuance, redemption, expiration             |

## Architecture overview

LedgerCore is built around four core concepts:

- **Account** — a named ledger account with a type (asset, liability, equity,
  revenue, expense) and a currency.
- **Entry** — an atomic double-entry record: one debit leg and one credit leg,
  always summing to zero.
- **Journal** — a group of entries that represent a single business operation
  (e.g. "PIX payment of R$ 100").
- **Balance** — a materialized, point-in-time view of an account's current state,
  derived from the event stream.

## Tech stack

- **Runtime**: Node.js 20+ / TypeScript 5+
- **Framework**: NestJS
- **Database**: PostgreSQL 16 (event store + materialized views)
- **Cache**: Redis (balance cache, distributed locks, idempotency keys)
- **Messaging**: Kafka (async projections, external event publishing)
- **Infra**: Kubernetes + Helm + Terraform (AWS EKS)
- **Observability**: OpenTelemetry + Prometheus + Grafana + Jaeger

## Status

🚧 Under active development — not production-ready.
