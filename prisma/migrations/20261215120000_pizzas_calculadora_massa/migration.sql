-- Calculadora de Produção de Massa (v1.252.0). ADITIVA.
-- AlterTable
ALTER TABLE "units" ADD COLUMN "pizzaDoughCalcToken" TEXT;

-- CreateTable
CREATE TABLE "pizza_dough_recipe_versions" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "changes" TEXT[],
    "reason" TEXT,
    "createdById" TEXT,
    "createdByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pizza_dough_recipe_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pizza_dough_productions" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "responsible" TEXT NOT NULL,
    "productionDate" TEXT NOT NULL,
    "largeBalls" INTEGER NOT NULL,
    "smallBalls" INTEGER NOT NULL,
    "malt" BOOLEAN NOT NULL DEFAULT false,
    "largeWeightG" INTEGER NOT NULL,
    "smallWeightG" INTEGER NOT NULL,
    "totalWeightG" DOUBLE PRECISION NOT NULL,
    "factor" DOUBLE PRECISION NOT NULL,
    "yieldG" DOUBLE PRECISION NOT NULL,
    "yieldSource" TEXT NOT NULL,
    "recipeVersion" INTEGER NOT NULL,
    "ingredients" JSONB NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'LINK',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pizza_dough_productions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "units_pizzaDoughCalcToken_key" ON "units"("pizzaDoughCalcToken");

-- CreateIndex
CREATE UNIQUE INDEX "pizza_dough_recipe_versions_version_key" ON "pizza_dough_recipe_versions"("version");

-- CreateIndex
CREATE INDEX "pizza_dough_productions_unitId_productionDate_idx" ON "pizza_dough_productions"("unitId", "productionDate");

-- AddForeignKey
ALTER TABLE "pizza_dough_productions" ADD CONSTRAINT "pizza_dough_productions_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
