"use client";

// Contornos dos estados: @svg-maps/brazil (VictorCazanave/svg-maps), CC BY 4.0.
import brasil from "@svg-maps/brazil";
import { Card, CardContent } from "@/app/_components/ui/card";
import { getEstado, getRegiao, REGIOES } from "@/app/_lib/contribuicao/estados";
import {
  formatarMoeda,
  resumirCota,
  type Exercicio,
  type StatusCota,
} from "@/app/_lib/contribuicao/regras";

interface MapaContribuicaoProps {
  exercicio: Exercicio;
  onSelecionar: (uf: string) => void;
}

const COR_PENDENTE = "#FFFFFF";
// Quem pagou só parte aparece com a cor da região mais clara.
const OPACIDADE: Record<StatusCota, number> = { QUITADO: 1, PARCIAL: 0.4, PENDENTE: 1 };

const MapaContribuicao = ({ exercicio, onSelecionar }: MapaContribuicaoProps) => {
  const cotaPorUf = new Map(exercicio.cotas.map((c) => [c.uf, c]));

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <h3 className="text-center text-lg font-bold">CONTRIBUIÇÃO {exercicio.ano}</h3>
        <svg
          viewBox={brasil.viewBox}
          role="img"
          aria-label={`Mapa da contribuição ${exercicio.ano} por estado`}
          className="mx-auto h-auto w-full max-w-[560px]"
        >
          {brasil.locations.map((local) => {
            const uf = local.id.toUpperCase();
            const estado = getEstado(uf);
            const cota = cotaPorUf.get(uf);
            if (!estado || !cota) return null;
            const r = resumirCota(cota);
            const cor = r.status === "PENDENTE" ? COR_PENDENTE : getRegiao(estado.regiao).cor;
            return (
              <path
                key={uf}
                d={local.path}
                fill={cor}
                fillOpacity={OPACIDADE[r.status]}
                stroke="#1f2937"
                strokeWidth={0.6}
                className="cursor-pointer transition-opacity hover:opacity-70"
                onClick={() => onSelecionar(uf)}
              >
                <title>
                  {`${estado.nome}: pago ${formatarMoeda(r.pago)} de ${formatarMoeda(cota.valor)}`}
                </title>
              </path>
            );
          })}
        </svg>

        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
          {REGIOES.map((r) => (
            <span key={r.id} className="flex items-center gap-1">
              <span className="h-3 w-3 border border-slate-500" style={{ backgroundColor: r.cor }} />
              {r.nome}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 border border-slate-500 bg-white" />
            Não pagou
          </span>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Cor clara = pagou só parte da cota.
        </p>
      </CardContent>
    </Card>
  );
};

export default MapaContribuicao;
