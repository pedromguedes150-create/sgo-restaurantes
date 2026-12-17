-- Termo de mudança de horário/escala (v1.253.0) — ADITIVA.
CREATE TYPE "ScheduleTermStatus" AS ENUM ('AGUARDANDO', 'ASSINADO', 'RECUSADO', 'CANCELADO', 'EXPIRADO');

CREATE TABLE "schedule_terms" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "unitId" TEXT NOT NULL,
    "unitName" TEXT NOT NULL,
    "collaboratorId" TEXT NOT NULL,
    "collaboratorName" TEXT NOT NULL,
    "status" "ScheduleTermStatus" NOT NULL DEFAULT 'AGUARDANDO',
    "input" JSONB NOT NULL,
    "textoDe" TEXT NOT NULL,
    "textoPara" TEXT NOT NULL,
    "valeDe" TEXT NOT NULL,
    "limite" TEXT NOT NULL,
    "zapDocToken" TEXT,
    "signers" JSONB NOT NULL,
    "signedFilePath" TEXT,
    "appliedScheduleId" TEXT,
    "appliedFrom" TEXT,
    "requestedById" TEXT NOT NULL,
    "requestedByName" TEXT NOT NULL,
    "motivo" TEXT,
    "signedAt" TIMESTAMP(3),
    "checkedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_terms_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "schedule_terms_number_key" ON "schedule_terms"("number");
CREATE UNIQUE INDEX "schedule_terms_zapDocToken_key" ON "schedule_terms"("zapDocToken");
CREATE INDEX "schedule_terms_unitId_status_idx" ON "schedule_terms"("unitId", "status");
CREATE INDEX "schedule_terms_collaboratorId_createdAt_idx" ON "schedule_terms"("collaboratorId", "createdAt");
