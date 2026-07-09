"use server";

import { prisma } from "../_lib/prisma";

const TIPO = "RECEITA";

export interface CategoriaNoGrupo {
  contaAzulCategoryId: string;
  // Ano-alvo (exercício) da categoria; null = soma por coluna/ano-calendário.
  ano: number | null;
}

export interface GrupoReceita {
  id: string;
  nome: string;
  cor: string;
  ordem: number;
  categorias: CategoriaNoGrupo[];
}

// Carrega os grupos de receita da usuária junto com as categorias associadas.
export async function getGruposReceita(): Promise<GrupoReceita[]> {
  try {
    const [grupos, associacoes] = await Promise.all([
      prisma.grupoCategoria.findMany({
        where: { tipo: TIPO },
        orderBy: { ordem: "asc" },
      }),
      prisma.categoriaAgrupada.findMany({
        where: { tipo: TIPO },
        orderBy: [{ grupoId: "asc" }, { ordem: "asc" }],
      }),
    ]);

    return grupos.map((grupo) => ({
      id: grupo.id,
      nome: grupo.nome,
      cor: grupo.cor,
      ordem: grupo.ordem,
      categorias: associacoes
        .filter((a) => a.grupoId === grupo.id)
        .map((a) => ({ contaAzulCategoryId: a.contaAzulCategoryId, ano: a.ano })),
    }));
  } catch (error) {
    console.error("[grupo-receita] Erro ao buscar grupos:", error);
    return [];
  }
}

export async function criarGrupoReceita(
  nome: string,
  cor: string
): Promise<{ success: boolean; grupo?: GrupoReceita; message?: string }> {
  const nomeLimpo = nome.trim();
  if (!nomeLimpo) {
    return { success: false, message: "Informe um nome para o grupo." };
  }
  try {
    const ordem = await prisma.grupoCategoria.count({ where: { tipo: TIPO } });
    const grupo = await prisma.grupoCategoria.create({
      data: { nome: nomeLimpo, cor, tipo: TIPO, ordem },
    });
    return {
      success: true,
      grupo: {
        id: grupo.id,
        nome: grupo.nome,
        cor: grupo.cor,
        ordem: grupo.ordem,
        categorias: [],
      },
    };
  } catch (error) {
    console.error("[grupo-receita] Erro ao criar grupo:", error);
    return { success: false, message: "Não foi possível criar o grupo." };
  }
}

export async function renomearGrupoReceita(
  id: string,
  nome: string
): Promise<{ success: boolean; message?: string }> {
  const nomeLimpo = nome.trim();
  if (!nomeLimpo) {
    return { success: false, message: "Informe um nome para o grupo." };
  }
  try {
    await prisma.grupoCategoria.update({
      where: { id },
      data: { nome: nomeLimpo },
    });
    return { success: true };
  } catch (error) {
    console.error("[grupo-receita] Erro ao renomear grupo:", error);
    return { success: false, message: "Não foi possível renomear o grupo." };
  }
}

// Exclui o grupo e desfaz as associações de suas categorias (elas voltam para
// "disponíveis").
export async function excluirGrupoReceita(
  id: string
): Promise<{ success: boolean; message?: string }> {
  try {
    await prisma.$transaction([
      prisma.categoriaAgrupada.deleteMany({
        where: { tipo: TIPO, grupoId: id },
      }),
      prisma.grupoCategoria.delete({ where: { id } }),
    ]);
    return { success: true };
  } catch (error) {
    console.error("[grupo-receita] Erro ao excluir grupo:", error);
    return { success: false, message: "Não foi possível excluir o grupo." };
  }
}

// Reescreve as associações categoria→grupo das RECEITAS (não toca nas despesas
// nem nas definições de grupo).
export async function salvarOrganizacaoReceitas(
  grupos: { groupId: string; categorias: CategoriaNoGrupo[] }[]
): Promise<{ success: boolean; message?: string }> {
  try {
    const createOps: ReturnType<typeof prisma.categoriaAgrupada.create>[] = [];
    for (const grupo of grupos) {
      for (let i = 0; i < grupo.categorias.length; i++) {
        const cat = grupo.categorias[i];
        createOps.push(
          prisma.categoriaAgrupada.create({
            data: {
              contaAzulCategoryId: cat.contaAzulCategoryId,
              grupoId: grupo.groupId,
              ordem: i,
              tipo: TIPO,
              ano: cat.ano,
            },
          })
        );
      }
    }

    await prisma.$transaction([
      prisma.categoriaAgrupada.deleteMany({ where: { tipo: TIPO } }),
      ...createOps,
    ]);

    return { success: true };
  } catch (error) {
    console.error("[grupo-receita] Erro ao salvar organização:", error);
    return { success: false, message: "Não foi possível salvar a organização." };
  }
}
