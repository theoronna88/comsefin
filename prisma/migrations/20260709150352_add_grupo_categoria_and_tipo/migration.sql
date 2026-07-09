-- AlterTable
ALTER TABLE "public"."CategoriaAgrupada" ADD COLUMN     "tipo" TEXT NOT NULL DEFAULT 'DESPESA';

-- CreateTable
CREATE TABLE "public"."grupos_categoria" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grupos_categoria_pkey" PRIMARY KEY ("id")
);
