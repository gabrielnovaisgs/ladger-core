---
name: write-adr
description: Use when writing or updating an Architecture Decision Record (ADR) for LedgerCore. Triggers on "write an ADR", "document this decision", "create an ADR for", or when the backlog-agent suggests an ADR at the end of a task card.
---

# Writing an ADR for LedgerCore

ADRs live in `docs/adr/` and follow a sequential numbering scheme: `NNN-kebab-case-title.md`.

## Before writing

1. Read existing ADRs in `docs/adr/` to check the next available number and absorb the established tone.
2. Read `docs/tasks/context.md` to cross-reference with decisions already logged.
3. If the ADR is linked to a LEDGER task, read that task card from `docs/tasks/` for context.

## Format

Use this exact structure — no sections added, none removed:

```markdown
# ADR-NNN: Title in Title Case

## Status
Proposed | Accepted | Deprecated | Superseded by ADR-NNN

## Context
What situation forces this decision? What constraints exist?
- 2–4 paragraphs of prose, not bullet lists
- Reference the LEDGER task if applicable (e.g., "This decision was made during LEDGER-004")
- Mention alternatives considered and why they were ruled out here

## Decision
One clear declarative sentence: "We will use X."
Follow with the key technical choices that implement the decision.

## Consequences
### Positive
- What becomes easier or possible because of this decision

### Negative / Trade-offs
- What becomes harder, slower, or more complex
- What is explicitly deferred (with a reference to the future LEDGER task)

## References
- Links to relevant docs, papers, or open-source references
```

## Naming convention

| Number | Title | File |
|---|---|---|
| 001 | First ADR | `001-kebab-case-title.md` |
| 002 | Second ADR | `002-kebab-case-title.md` |

Zero-pad to 3 digits. Filename must match the title in kebab-case.

## After writing

1. Add the ADR to the table in `docs/tasks/context.md` under "ADRs generated".
2. If the ADR is marked as pending in `context.md` (e.g., "ADR-003 — to be written"), update its status there.

## LedgerCore-specific conventions

- **Amounts**: always mention that amounts are stored as BigInt (integer cents), never float — this is a standing invariant across all ADRs.
- **Event sourcing**: reference ADR-001 when any decision touches the event store or projections.
- **Prisma migrations**: reference ADR-002 when schema changes are involved.
- **Status**: new ADRs start as "Proposed". Change to "Accepted" once the implementation is complete and the PR is merged.
