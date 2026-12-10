// Regras da Contribuição de Representatividade (funções puras, sem banco).
// Datas trafegam como "YYYY-MM-DD", que comparam corretamente como texto.

export const MODALIDADES = [
  "INTEGRAL",
  "PARCELADO",
  "ATE_PRAZO_FINAL",
  "APOS_PRAZO",
] as const;

export type Modalidade = (typeof MODALIDADES)[number];

export const ROTULO_MODALIDADE: Record<Modalidade, string> = {
  INTEGRAL: "Integral",
  PARCELADO: "Parcelado",
  ATE_PRAZO_FINAL: "Até o prazo final",
  APOS_PRAZO: "Após o prazo",
};

export type StatusCota = "QUITADO" | "PARCIAL" | "PENDENTE";

export interface Prazos {
  prazoIntegral: string;
  prazoParcelado: string;
  prazoFinal: string;
  acrescimoPercentual: number;
}

export interface Pagamento {
  id: string;
  valor: number;
  dataPagamento: string;
  modalidade: Modalidade;
  observacao: string | null;
}

export interface Cota {
  id: string;
  uf: string;
  valor: number;
  pagamentos: Pagamento[];
}

export interface Exercicio extends Prazos {
  id: string;
  ano: number;
  cotas: Cota[];
}

export type TotaisPorModalidade = Record<Modalidade, number>;

export interface ResumoCota {
  pago: number;
  falta: number;
  status: StatusCota;
  porModalidade: TotaisPorModalidade;
  ultimaData: string | null;
}

export interface ResumoExercicio {
  previsto: number;
  pago: number;
  falta: number;
  quitados: number;
  totalEstados: number;
  porModalidade: TotaisPorModalidade;
}

export function isModalidade(valor: string): valor is Modalidade {
  return (MODALIDADES as readonly string[]).includes(valor);
}

const arredondar = (valor: number): number => Math.round(valor * 100) / 100;

const totaisZerados = (): TotaisPorModalidade => ({
  INTEGRAL: 0,
  PARCELADO: 0,
  ATE_PRAZO_FINAL: 0,
  APOS_PRAZO: 0,
});

// Modalidade sugerida pela data; quem registra pode trocar (a planilha
// registrou como "integral" pagamentos feitos dias depois de 30/04).
export function sugerirModalidade(data: string, prazos: Prazos): Modalidade {
  if (data <= prazos.prazoIntegral) return "INTEGRAL";
  if (data <= prazos.prazoParcelado) return "PARCELADO";
  if (data <= prazos.prazoFinal) return "ATE_PRAZO_FINAL";
  return "APOS_PRAZO";
}

export function valorComAcrescimo(valor: number, percentual: number): number {
  return arredondar(valor * (1 + percentual / 100));
}

export function resumirCota(cota: Cota): ResumoCota {
  const porModalidade = cota.pagamentos.reduce(
    (acc, p) => ({ ...acc, [p.modalidade]: arredondar(acc[p.modalidade] + p.valor) }),
    totaisZerados(),
  );
  const pago = arredondar(cota.pagamentos.reduce((acc, p) => acc + p.valor, 0));
  const falta = arredondar(Math.max(0, cota.valor - pago));
  const ultimaData = cota.pagamentos.reduce<string | null>(
    (maior, p) => (maior === null || p.dataPagamento > maior ? p.dataPagamento : maior),
    null,
  );

  const status: StatusCota =
    pago <= 0 ? "PENDENTE" : falta > 0 ? "PARCIAL" : "QUITADO";

  return { pago, falta, status, porModalidade, ultimaData };
}

export function resumirExercicio(exercicio: Exercicio): ResumoExercicio {
  return exercicio.cotas.reduce<ResumoExercicio>(
    (acc, cota) => {
      const r = resumirCota(cota);
      return {
        previsto: arredondar(acc.previsto + cota.valor),
        pago: arredondar(acc.pago + r.pago),
        falta: arredondar(acc.falta + r.falta),
        quitados: acc.quitados + (r.status === "QUITADO" ? 1 : 0),
        totalEstados: acc.totalEstados + 1,
        porModalidade: {
          INTEGRAL: arredondar(acc.porModalidade.INTEGRAL + r.porModalidade.INTEGRAL),
          PARCELADO: arredondar(acc.porModalidade.PARCELADO + r.porModalidade.PARCELADO),
          ATE_PRAZO_FINAL: arredondar(
            acc.porModalidade.ATE_PRAZO_FINAL + r.porModalidade.ATE_PRAZO_FINAL,
          ),
          APOS_PRAZO: arredondar(acc.porModalidade.APOS_PRAZO + r.porModalidade.APOS_PRAZO),
        },
      };
    },
    {
      previsto: 0,
      pago: 0,
      falta: 0,
      quitados: 0,
      totalEstados: 0,
      porModalidade: totaisZerados(),
    },
  );
}

// Prazos padrão de um exercício novo (os mesmos dias da planilha de 2026).
export function prazosPadrao(ano: number): Prazos {
  return {
    prazoIntegral: `${ano}-04-30`,
    prazoParcelado: `${ano}-10-31`,
    prazoFinal: `${ano}-12-31`,
    acrescimoPercentual: 10,
  };
}

const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarMoeda(valor: number): string {
  return MOEDA.format(valor);
}

// Aceita "168.750,00", "168750,5", "168750.50" e "R$ 168.750"; null se inválido.
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/[R$\s]/g, "");
  if (!limpo) return null;
  const soMilhar = /^\d{1,3}(\.\d{3})+$/.test(limpo);
  const normalizado =
    limpo.includes(",") || soMilhar
      ? limpo.replace(/\./g, "").replace(",", ".")
      : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null;
  return Number(normalizado);
}

// Valor em reais para preencher campo de formulário: 168750 -> "168.750,00".
export function valorParaCampo(valor: number): string {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Data de hoje em Brasília no formato "YYYY-MM-DD".
export function hojeIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

// "2026-04-30" -> "30/04/2026", sem passar por Date (evita erro de fuso).
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}
