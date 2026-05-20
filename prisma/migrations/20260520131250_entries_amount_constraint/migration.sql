-- This is an empty migration.
ALTER TABLE "entries" ADD CONSTRAINT entries_amount_positive CHECK (amount > 0);