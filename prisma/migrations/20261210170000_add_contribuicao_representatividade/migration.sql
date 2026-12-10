-- CreateTable
CREATE TABLE "exercicios_contribuicao" (
    "id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "prazoIntegral" DATE NOT NULL,
    "prazoParcelado" DATE NOT NULL,
    "prazoFinal" DATE NOT NULL,
    "acrescimoPercentual" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercicios_contribuicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cotas_contribuicao" (
    "id" TEXT NOT NULL,
    "uf" VARCHAR(2) NOT NULL,
    "valor" DECIMAL(15,2) NOT NULL,
    "exercicioId" TEXT NOT NULL,

    CONSTRAINT "cotas_contribuicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos_contribuicao" (
    "id" TEXT NOT NULL,
    "valor" DECIMAL(15,2) NOT NULL,
    "dataPagamento" DATE NOT NULL,
    "modalidade" TEXT NOT NULL DEFAULT 'INTEGRAL',
    "observacao" TEXT,
    "cotaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagamentos_contribuicao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "exercicios_contribuicao_ano_key" ON "exercicios_contribuicao"("ano");

-- CreateIndex
CREATE UNIQUE INDEX "cotas_contribuicao_exercicioId_uf_key" ON "cotas_contribuicao"("exercicioId", "uf");

-- CreateIndex
CREATE INDEX "pagamentos_contribuicao_cotaId_idx" ON "pagamentos_contribuicao"("cotaId");

-- AddForeignKey
ALTER TABLE "cotas_contribuicao" ADD CONSTRAINT "cotas_contribuicao_exercicioId_fkey" FOREIGN KEY ("exercicioId") REFERENCES "exercicios_contribuicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos_contribuicao" ADD CONSTRAINT "pagamentos_contribuicao_cotaId_fkey" FOREIGN KEY ("cotaId") REFERENCES "cotas_contribuicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

