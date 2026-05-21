-- AlterTable
ALTER TABLE "journals" ALTER COLUMN "posted_at" DROP NOT NULL,
ALTER COLUMN "voided_at" DROP NOT NULL;
