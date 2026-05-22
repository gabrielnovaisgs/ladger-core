---
name: prisma-migration
description: Use when creating, modifying, reviewing, or running Prisma database migrations in LedgerCore. Triggers on "add a column", "change the schema", "create a migration", "update prisma schema", or any task that involves prisma/schema.prisma or the migrations directory.
---

# Prisma Migration Workflow for LedgerCore

## Hard rules — never break these

- **Never modify a migration file that has already been committed.** If a migration is wrong, create a new one that corrects it.
- **Never delete a migration file.**
- **Never write migration SQL by hand** unless Prisma cannot generate it (e.g., custom CHECK constraints, partial indexes). In that case, generate first, then append raw SQL at the bottom.
- **amounts are always BigInt** — never Decimal, Float, or Int for monetary values anywhere in the schema.

## Workflow

### 1. Modify the schema first

Edit `prisma/schema.prisma`. Do not touch any file in `prisma/migrations/` directly.

### 2. Check pending state

```bash
bun run prisma migrate status
```

If there are unapplied migrations, apply them before generating a new one.

### 3. Generate the migration

```bash
bun run prisma migrate dev --name <descriptive_name>
```

Naming convention: `snake_case`, descriptive of the change.

Examples:
- `add_redis_cache_ttl_to_accounts`
- `add_balance_snapshots_table`
- `add_base_currency_to_journals`

### 4. Review the generated SQL

Open the generated file in `prisma/migrations/`. Check:
- The SQL matches what you intended
- No accidental DROP or ALTER that loses data
- BigInt used for all amount columns (`BIGINT NOT NULL`)
- Constraints are correct (e.g., `CHECK (amount > 0)` for entry amounts)

### 5. Add raw SQL if needed

If you need constraints Prisma cannot express (CHECK, partial indexes, custom triggers), append them after the generated SQL in the migration file. Mark them with a comment: `-- custom: reason`.

### 6. Run integration tests

```bash
bun test:infra
```

Tests use Testcontainers — they spin up a real PostgreSQL and apply all migrations from scratch. If tests fail, the migration has a problem.

### 7. Never reset in shared environments

`prisma migrate reset` wipes the database. Only use it locally in your own dev environment, never in a shared or CI environment.

## Migration history in this project

Check `docs/tasks/context.md` for the current migration sequence under LEDGER-002. New migrations must be consistent with that history.

## Common footguns

- **Default values on existing columns**: PostgreSQL locks the table during `ALTER TABLE ... ADD COLUMN ... DEFAULT`. For large tables, use `ADD COLUMN` without default, then `UPDATE`, then `ADD CONSTRAINT`.
- **Renaming columns**: Prisma generates a destructive `ALTER TABLE RENAME COLUMN`. Consider adding the new column + backfill + drop old instead, across two migrations.
- **BigInt in Prisma**: declare as `amount BigInt` in the schema. It maps to `BIGINT` in PostgreSQL and `bigint` in TypeScript. Never use `Int` or `Decimal` for amounts.
