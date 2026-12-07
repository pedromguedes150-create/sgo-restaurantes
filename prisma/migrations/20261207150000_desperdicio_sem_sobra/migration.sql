-- Desperdício: dia declarado "sem sobra" (v1.248.0). ADITIVA.
-- CreateTable
CREATE TABLE "waste_none_days" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "operationalDate" TEXT NOT NULL,
    "createdById" TEXT,
    "createdByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_none_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "waste_none_days_unitId_operationalDate_key" ON "waste_none_days"("unitId", "operationalDate");

-- AddForeignKey
ALTER TABLE "waste_none_days" ADD CONSTRAINT "waste_none_days_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
