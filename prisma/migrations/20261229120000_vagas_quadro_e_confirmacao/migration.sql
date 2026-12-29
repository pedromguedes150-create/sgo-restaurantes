-- Vagas: conferência contra o quadro da unidade e confirmação de 30 dias
-- (v1.258.0). ADITIVA: só colunas opcionais. Nenhuma linha existente muda.
ALTER TABLE "vaga_solicitacoes"
  ADD COLUMN "quadroJustificativa"       TEXT,
  ADD COLUMN "quadroRevisadoAcima"       INTEGER,
  ADD COLUMN "quadroRevisadoPorNome"     TEXT,
  ADD COLUMN "quadroRevisadoEm"          TIMESTAMP(3),
  ADD COLUMN "confirmacaoPedidaEm"       TIMESTAMP(3),
  ADD COLUMN "confirmadaEm"              TIMESTAMP(3),
  ADD COLUMN "confirmacaoAvisoEm"        TIMESTAMP(3),
  ADD COLUMN "cancelamentoPedidoEm"      TIMESTAMP(3),
  ADD COLUMN "cancelamentoPedidoPorNome" TEXT,
  ADD COLUMN "cancelamentoPedidoMotivo"  TEXT;
