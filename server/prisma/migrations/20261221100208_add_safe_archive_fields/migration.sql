-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "archived_at" TIMESTAMP(3),
ADD COLUMN     "archived_by_id" UUID;

-- AlterTable
ALTER TABLE "quotations" ADD COLUMN     "archived_at" TIMESTAMP(3),
ADD COLUMN     "archived_by_id" UUID;

-- CreateIndex
CREATE INDEX "customers_archived_at_idx" ON "customers"("archived_at");

-- CreateIndex
CREATE INDEX "quotations_archived_at_idx" ON "quotations"("archived_at");
