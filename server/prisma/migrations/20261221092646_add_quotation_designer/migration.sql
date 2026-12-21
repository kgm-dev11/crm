-- CreateTable
CREATE TABLE "quotation_design_documents" (
    "id" UUID NOT NULL,
    "quotation_id" UUID NOT NULL,
    "template_id" TEXT NOT NULL,
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "sections" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotation_design_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_media_assets" (
    "id" UUID NOT NULL,
    "quotation_id" UUID NOT NULL,
    "document_id" UUID,
    "filename" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "caption" TEXT,
    "uploaded_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quotation_design_documents_quotation_id_idx" ON "quotation_design_documents"("quotation_id");

-- CreateIndex
CREATE UNIQUE INDEX "quotation_design_documents_quotation_id_template_id_revisio_key" ON "quotation_design_documents"("quotation_id", "template_id", "revision_number");

-- CreateIndex
CREATE UNIQUE INDEX "quotation_media_assets_storage_key_key" ON "quotation_media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "quotation_media_assets_quotation_id_idx" ON "quotation_media_assets"("quotation_id");

-- AddForeignKey
ALTER TABLE "quotation_design_documents" ADD CONSTRAINT "quotation_design_documents_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_design_documents" ADD CONSTRAINT "quotation_design_documents_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_media_assets" ADD CONSTRAINT "quotation_media_assets_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_media_assets" ADD CONSTRAINT "quotation_media_assets_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "quotation_design_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_media_assets" ADD CONSTRAINT "quotation_media_assets_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
