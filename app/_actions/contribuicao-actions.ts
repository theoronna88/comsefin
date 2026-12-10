"use server";

import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/app/api/auth/[...nextauth]/authOptions";
import { prisma } from "../_lib/prisma";
import { ESTADOS } from "../_lib/contribuicao/estados";
import {
  MODALIDADES,
  prazosPadrao,
  type Exercicio,
  type Modalidade,
} from "../_lib/contribuicao/regras";

export type Resultado<T = undefined> =
  | { success: true; data: T }
  | { success: false; message: string };

const FUSO = "America/Sao_Paulo";
const ANO_MINIMO = 2000;
const ANO_MAXIMO = 2100;

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const valorPositivo = z.number().finite().positive("Informe um valor maior que zero.");
const anoValido = z.number().int().min(ANO_MINIMO).max(ANO_MAXIMO);

const pagamentoSchema = z.object({
  cotaId: z.string().min(1),
  valor: valorPositivo,
  dataPagamento: dataIso,
  modalidade: z.enum(MODALIDADES),
  observacao: z.string().trim().max(500).optional(),
});

const prazosSchema = z
  .object({
    exercicioId: z.string().min(1),
    prazoIntegral: dataIso,
    prazoParcelado: dataIso,
    prazoFinal: dataIso,
    acrescimoPercentual: z.number().finite().min(0).max(100),
  })
  .refine(
    (p) => p.prazoIntegral <= p.prazoParcelado && p.prazoParcelado <= p.prazoFinal,
    "Os prazos precisam estar em ordem (integral ≤ parcelado ≤ final).",
  );

export type PagamentoInput = z.infer<typeof pagamentoSchema>;
export type PrazosInput = z.infer<typeof prazosSchema>;

const incluirCotas = {
  cotas: { include: { pagamentos: { orderBy: { dataPagamento: "asc" } } } },
} satisfies Prisma.ExercicioContribuicaoInclude;

type ExercicioComCotas = Prisma.ExercicioContribuicaoGetPayload<{
  include: typeof incluirCotas;
}>;

const paraData = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);
const paraIso = (data: Date): string => data.toISOString().slice(0, 10);

async function exigirSessao(): Promise<boolean> {
  const session = await getServerSession(authOptions);
  return Boolean(session && !session.error);
}

function anoCorrente(): number {
  const ano = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, year: "numeric" }).format(
    new Date(),
  );
  return Number(ano);
}

function paraExercicio(ex: ExercicioComCotas): Exercicio {
  return {
    id: ex.id,
    ano: ex.ano,
    prazoIntegral: paraIso(ex.prazoIntegral),
    prazoParcelado: paraIso(ex.prazoParcelado),
    prazoFinal: paraIso(ex.prazoFinal),
    acrescimoPercentual: Number(ex.acrescimoPercentual),
    cotas: ex.cotas.map((c) => ({
      id: c.id,
      uf: c.uf,
      valor: Number(c.valor),
      pagamentos: c.pagamentos.map((p) => ({
        id: p.id,
        valor: Number(p.valor),
        dataPagamento: paraIso(p.dataPagamento),
        modalidade: p.modalidade as Modalidade,
        observacao: p.observacao,
      })),
    })),
  };
}

function primeiraMensagem(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos.";
}

// Cria o exercício do ano copiando as cotas do último ano cadastrado
// (ou com cota zero, se for o primeiro).
async function criarExercicio(ano: number): Promise<ExercicioComCotas> {
  const anterior = await prisma.exercicioContribuicao.findFirst({
    where: { ano: { lt: ano } },
    orderBy: { ano: "desc" },
    include: { cotas: true },
  });
  const cotaAnterior = new Map(anterior?.cotas.map((c) => [c.uf, c.valor]) ?? []);
  const prazos = prazosPadrao(ano);

  try {
    return await prisma.exercicioContribuicao.create({
      data: {
        ano,
        prazoIntegral: paraData(prazos.prazoIntegral),
        prazoParcelado: paraData(prazos.prazoParcelado),
        prazoFinal: paraData(prazos.prazoFinal),
        acrescimoPercentual: prazos.acrescimoPercentual,
        cotas: {
          create: ESTADOS.map((e) => ({ uf: e.uf, valor: cotaAnterior.get(e.uf) ?? 0 })),
        },
      },
      include: incluirCotas,
    });
  } catch (error) {
    // Duas abas abrindo o ano novo ao mesmo tempo: a outra criou primeiro.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return prisma.exercicioContribuicao.findUniqueOrThrow({
        where: { ano },
        include: incluirCotas,
      });
    }
    throw error;
  }
}

export async function getExercicioCorrente(): Promise<Resultado<Exercicio>> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  const ano = anoCorrente();
  try {
    const existente = await prisma.exercicioContribuicao.findUnique({
      where: { ano },
      include: incluirCotas,
    });
    return { success: true, data: paraExercicio(existente ?? (await criarExercicio(ano))) };
  } catch (error) {
    console.error("[contribuicao] Erro ao abrir o exercício corrente:", error);
    return { success: false, message: "Não foi possível carregar a contribuição do ano." };
  }
}

export async function getExercicio(ano: number): Promise<Resultado<Exercicio | null>> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  const parsed = anoValido.safeParse(ano);
  if (!parsed.success) return { success: false, message: "Ano inválido." };
  try {
    const ex = await prisma.exercicioContribuicao.findUnique({
      where: { ano: parsed.data },
      include: incluirCotas,
    });
    return { success: true, data: ex ? paraExercicio(ex) : null };
  } catch (error) {
    console.error(`[contribuicao] Erro ao buscar o exercício ${ano}:`, error);
    return { success: false, message: "Não foi possível carregar o exercício." };
  }
}

export async function listarAnosContribuicao(): Promise<Resultado<number[]>> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  try {
    const anos = await prisma.exercicioContribuicao.findMany({
      select: { ano: true },
      orderBy: { ano: "desc" },
    });
    return { success: true, data: anos.map((a) => a.ano) };
  } catch (error) {
    console.error("[contribuicao] Erro ao listar anos:", error);
    return { success: false, message: "Não foi possível listar os anos." };
  }
}

export async function registrarPagamento(input: PagamentoInput): Promise<Resultado> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  const parsed = pagamentoSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: primeiraMensagem(parsed.error) };
  const { cotaId, valor, dataPagamento, modalidade, observacao } = parsed.data;
  try {
    await prisma.pagamentoContribuicao.create({
      data: {
        cotaId,
        valor,
        dataPagamento: paraData(dataPagamento),
        modalidade,
        observacao: observacao || null,
      },
    });
    return { success: true, data: undefined };
  } catch (error) {
    console.error("[contribuicao] Erro ao registrar pagamento:", error);
    return { success: false, message: "Não foi possível registrar o pagamento." };
  }
}

export async function excluirPagamento(id: string): Promise<Resultado> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  if (!id) return { success: false, message: "Pagamento inválido." };
  try {
    await prisma.pagamentoContribuicao.delete({ where: { id } });
    return { success: true, data: undefined };
  } catch (error) {
    console.error("[contribuicao] Erro ao excluir pagamento:", error);
    return { success: false, message: "Não foi possível excluir o pagamento." };
  }
}

export async function atualizarCota(cotaId: string, valor: number): Promise<Resultado> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  const parsed = z.number().finite().min(0).safeParse(valor);
  if (!cotaId || !parsed.success) return { success: false, message: "Valor de cota inválido." };
  try {
    await prisma.cotaContribuicao.update({ where: { id: cotaId }, data: { valor: parsed.data } });
    return { success: true, data: undefined };
  } catch (error) {
    console.error("[contribuicao] Erro ao atualizar cota:", error);
    return { success: false, message: "Não foi possível atualizar a cota." };
  }
}

export async function atualizarPrazos(input: PrazosInput): Promise<Resultado> {
  if (!(await exigirSessao())) return { success: false, message: "Sessão expirada." };
  const parsed = prazosSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: primeiraMensagem(parsed.error) };
  const { exercicioId, prazoIntegral, prazoParcelado, prazoFinal, acrescimoPercentual } =
    parsed.data;
  try {
    await prisma.exercicioContribuicao.update({
      where: { id: exercicioId },
      data: {
        prazoIntegral: paraData(prazoIntegral),
        prazoParcelado: paraData(prazoParcelado),
        prazoFinal: paraData(prazoFinal),
        acrescimoPercentual,
      },
    });
    return { success: true, data: undefined };
  } catch (error) {
    console.error("[contribuicao] Erro ao atualizar prazos:", error);
    return { success: false, message: "Não foi possível salvar os prazos." };
  }
}
