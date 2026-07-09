"use server";

import { prisma } from "../_lib/prisma";

interface GrupoComCategorias {
  groupId: string | null; // ID do grupo estático ou null se desagrupado
  contaAzulCategoryIds: string[];
}

export async function salvarOrganizacaoCategorias(
  grupos: GrupoComCategorias[]
) {
  try {
    const createOps: ReturnType<typeof prisma.categoriaAgrupada.create>[] = [];

    // Escopa só as DESPESAS — a organização de RECEITA vive na mesma tabela
    // com tipo="RECEITA" e não pode ser apagada aqui.
    const deleteOp = prisma.categoriaAgrupada.deleteMany({
      where: { tipo: "DESPESA" },
    });

    for (const grupo of grupos) {
      if (grupo.groupId) {
        for (let i = 0; i < grupo.contaAzulCategoryIds.length; i++) {
          const catId = grupo.contaAzulCategoryIds[i];

          createOps.push(
            prisma.categoriaAgrupada.create({
              data: {
                contaAzulCategoryId: catId,
                grupoId: grupo.groupId,
                ordem: i,
                tipo: "DESPESA",
              },
            })
          );
        }
      }
    }

    await prisma.$transaction([deleteOp, ...createOps]);

    return { success: true };
  } catch (error) {
    console.error("[SERVER] Erro ao salvar organização das categorias:", error);
    return {
      success: false,
      message: "Não foi possível salvar a organização.",
    };
  }
}

export async function resetarOrganizacaoCategorias() {
  try {
    await prisma.categoriaAgrupada.deleteMany({ where: { tipo: "DESPESA" } });
    return { success: true };
  } catch (error) {
    console.error("Erro ao resetar organização:", error);
    return {
      success: false,
      message: "Não foi possível resetar a organização.",
    };
  }
}

export interface CategoriaOrganizacaoSalva {
  id: string;
  contaAzulCategoryId: string;
  grupoId: string;
  ordem: number;
}

export async function getOrganizacaoCategorias(): Promise<
  CategoriaOrganizacaoSalva[]
> {
  try {
    const organizacao = await prisma.categoriaAgrupada.findMany({
      where: { tipo: "DESPESA" },
      orderBy: [{ grupoId: "asc" }, { ordem: "asc" }],
    });
    return organizacao;
  } catch (error) {
    console.error("Erro ao buscar organização das categorias:", error);
    return [];
  }
}
