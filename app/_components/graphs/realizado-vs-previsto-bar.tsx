"use client";

import LoadingComsefaz from "@/app/_components/comsefaz-loading";
import { Orcamento } from "@/app/_lib/types";

const COR_REALIZADO = "#c8561f";
const COR_PREVISTO = "#3a78c0";

// Soma os valores do orçamento das categorias informadas (o `codigo` do item
// do orçamento é o id da categoria no Conta Azul).
export function somarOrcamento(
  budget: Orcamento | null | undefined,
  categoriaIds: Array<string | number>,
): number {
  if (!budget?.valores) return 0;
  const ids = new Set(categoriaIds.map(String));
  return budget.valores.reduce(
    (acc, v) =>
      v.item?.codigo && ids.has(String(v.item.codigo))
        ? acc + Number(v.valor)
        : acc,
    0,
  );
}

const formatar = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface RealizadoVsPrevistoBarProps {
  title: string;
  realizado: number;
  previsto: number;
  /** Rótulo do lado realizado (ex.: "Realizado", "Gasto"). */
  labelRealizado?: string;
  /** Rótulo do lado previsto (ex.: "Previsto", "Orçado"). */
  labelPrevisto?: string;
  searching?: boolean;
  year: string;
}

/**
 * Barra única "Realizado x Previsto": a barra inteira representa o previsto e
 * o preenchimento laranja o quanto já foi realizado, com o percentual dentro.
 */
export function RealizadoVsPrevistoBar({
  title,
  realizado,
  previsto,
  labelRealizado = "Realizado",
  labelPrevisto = "Previsto",
  searching,
  year,
}: RealizadoVsPrevistoBarProps) {
  if (searching) {
    return (
      <div className="flex items-center justify-center py-8">
        <LoadingComsefaz width={120} height={120} />
      </div>
    );
  }

  const percentual = previsto > 0 ? (realizado / previsto) * 100 : null;
  const preenchimento = percentual === null ? 0 : Math.min(percentual, 100);
  const diferenca = previsto - realizado;

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-white p-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold">
          {title} {year && `- ${year}`}
        </h3>
        {previsto > 0 && (
          <p className="text-sm text-muted-foreground">
            {diferenca >= 0 ? "Falta realizar" : "Excedente"}:{" "}
            <span className="font-semibold">
              {formatar(Math.abs(diferenca))}
            </span>
          </p>
        )}
      </div>

      {previsto <= 0 ? (
        <p className="py-6 text-center text-muted-foreground">
          Nenhum valor {labelPrevisto.toLowerCase()} no orçamento de{" "}
          {year || "este ano"} para as categorias selecionadas.
          {realizado > 0 && (
            <>
              {" "}
              {labelRealizado}: <strong>{formatar(realizado)}</strong>
            </>
          )}
        </p>
      ) : (
        <div className="flex items-center gap-6">
          <div className="w-44 shrink-0 text-center">
            <p
              className="text-2xl font-bold leading-tight"
              style={{ color: COR_REALIZADO }}
            >
              {labelRealizado}
            </p>
            <p className="font-semibold" style={{ color: COR_REALIZADO }}>
              {formatar(realizado)}
            </p>
          </div>

          <div
            className="relative h-16 flex-1 overflow-hidden rounded"
            style={{ backgroundColor: COR_PREVISTO }}
          >
            <div
              className="h-full"
              style={{
                width: `${preenchimento}%`,
                backgroundColor: COR_REALIZADO,
              }}
            />
            <span
              className="absolute inset-y-0 flex items-center text-2xl font-bold text-white"
              style={
                // Percentual dentro do preenchimento; se ele for estreito
                // demais, o texto vai para logo depois dele (sobre o azul).
                preenchimento >= 15
                  ? { right: `calc(${100 - preenchimento}% + 16px)` }
                  : { left: `calc(${preenchimento}% + 12px)` }
              }
            >
              {percentual!.toFixed(0)}%
            </span>
          </div>

          <div className="w-44 shrink-0 text-center">
            <p
              className="text-2xl font-bold leading-tight"
              style={{ color: COR_PREVISTO }}
            >
              {labelPrevisto}
            </p>
            <p className="font-semibold" style={{ color: COR_PREVISTO }}>
              {formatar(previsto)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
