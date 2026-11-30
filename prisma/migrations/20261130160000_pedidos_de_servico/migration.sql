-- CreateTable
CREATE TABLE "servico_destinos" (
    "tipo" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "urlBase" TEXT,
    "chaveCifrada" TEXT,
    "chaveEm" TIMESTAMP(3),
    "fotoObrigatoria" BOOLEAN NOT NULL DEFAULT false,
    "prazoAvaliacaoDias" INTEGER NOT NULL DEFAULT 7,
    "notaMinima" INTEGER NOT NULL DEFAULT 3,
    "consultadoAte" TEXT,
    "opcoes" JSONB,
    "opcoesEm" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servico_destinos_pkey" PRIMARY KEY ("tipo")
);

-- CreateTable
CREATE TABLE "servico_destino_unidades" (
    "tipo" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "nomeNoDestino" TEXT NOT NULL,

    CONSTRAINT "servico_destino_unidades_pkey" PRIMARY KEY ("tipo","unitId")
);

-- CreateTable
CREATE TABLE "servico_pedidos" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "tipo" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "setor" TEXT,
    "tipoServico" TEXT,
    "onde" TEXT,
    "descricao" TEXT NOT NULL,
    "prioridade" TEXT NOT NULL DEFAULT 'normal',
    "fotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "solicitanteId" TEXT,
    "solicitanteNome" TEXT NOT NULL,
    "telefone" TEXT,
    "situacao" TEXT NOT NULL DEFAULT 'ENVIANDO',
    "numeroDestino" TEXT,
    "os" TEXT,
    "tecnico" TEXT,
    "iniciadoEm" TIMESTAMP(3),
    "executadoEm" TIMESTAMP(3),
    "servicoExecutado" TEXT,
    "nota" INTEGER,
    "comentario" TEXT,
    "motivoCancelamento" TEXT,
    "destinoAtualizadoEm" TEXT,
    "ciclo" INTEGER NOT NULL DEFAULT 1,
    "envioSituacao" TEXT NOT NULL DEFAULT 'NA_FILA',
    "envioTentativas" INTEGER NOT NULL DEFAULT 0,
    "envioHttp" INTEGER,
    "envioMotivo" TEXT,
    "envioProximaEm" TIMESTAMP(3),
    "envioDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviadoEm" TIMESTAMP(3),
    "avaliacaoNota" INTEGER,
    "avaliacaoComentario" TEXT,
    "avaliacaoPorId" TEXT,
    "avaliacaoPorNome" TEXT,
    "avaliacaoEm" TIMESTAMP(3),
    "avaliacaoSituacao" TEXT,
    "avaliacaoTentativas" INTEGER NOT NULL DEFAULT 0,
    "avaliacaoMotivo" TEXT,
    "avaliacaoProximaEm" TIMESTAMP(3),
    "canceladoPorNome" TEXT,
    "canceladoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servico_pedidos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servico_pedido_eventos" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "dados" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "servico_pedido_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "servico_pedidos_number_key" ON "servico_pedidos"("number");

-- CreateIndex
CREATE INDEX "servico_pedidos_unitId_createdAt_idx" ON "servico_pedidos"("unitId", "createdAt");

-- CreateIndex
CREATE INDEX "servico_pedidos_solicitanteId_createdAt_idx" ON "servico_pedidos"("solicitanteId", "createdAt");

-- CreateIndex
CREATE INDEX "servico_pedidos_envioSituacao_envioProximaEm_idx" ON "servico_pedidos"("envioSituacao", "envioProximaEm");

-- CreateIndex
CREATE INDEX "servico_pedido_eventos_pedidoId_createdAt_idx" ON "servico_pedido_eventos"("pedidoId", "createdAt");

-- AddForeignKey
ALTER TABLE "servico_pedidos" ADD CONSTRAINT "servico_pedidos_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_pedido_eventos" ADD CONSTRAINT "servico_pedido_eventos_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "servico_pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

