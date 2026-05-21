-- Drop unique constraint on journal_id: one journal can have many events
DROP INDEX "journal_events_journal_id_key";

-- Composite index for efficient event replay ordered by sequence
CREATE INDEX "journal_events_journal_id_sequence_idx" ON "journal_events"("journal_id", "sequence");
