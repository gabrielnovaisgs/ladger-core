-- AlterTable
ALTER TABLE "journal_events" ALTER COLUMN "occurred_at" DROP DEFAULT,
ALTER COLUMN "occurred_at" SET DATA TYPE TIMESTAMPTZ(6);
