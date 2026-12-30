-- Vaga ⇄ candidato (v1.261.0): qual vaga cada candidato do RH preenche e de
-- onde veio a situação da vaga. ADITIVA: uma tabela nova e uma coluna opcional.
ALTER TABLE "vaga_solicitacoes" ADD COLUMN "rhSituacaoOrigem" TEXT;

CREATE TABLE "vaga_candidatos" (
    "id" TEXT NOT NULL,
    "vagaId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "candidatoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "fase" TEXT,
    "faseEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "etapa" TEXT,
    "inicioDoProcesso" TIMESTAMP(3),
    "colaboradorId" TEXT,
    "vistoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vaga_candidatos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vaga_candidatos_unitId_candidatoId_key" ON "vaga_candidatos"("unitId", "candidatoId");
CREATE INDEX "vaga_candidatos_vagaId_idx" ON "vaga_candidatos"("vagaId");

ALTER TABLE "vaga_candidatos" ADD CONSTRAINT "vaga_candidatos_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "vaga_solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
