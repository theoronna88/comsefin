import { Card, CardContent, CardHeader, CardTitle } from "@/app/_components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_components/ui/table";
import { ESTADOS } from "@/app/_lib/contribuicao/estados";
import {
  formatarData,
  formatarMoeda,
  resumirCota,
  valorComAcrescimo,
  type Exercicio,
} from "@/app/_lib/contribuicao/regras";

interface InadimplentesProps {
  exercicio: Exercicio;
  onSelecionar: (uf: string) => void;
}

const Inadimplentes = ({ exercicio, onSelecionar }: InadimplentesProps) => {
  const cotaPorUf = new Map(exercicio.cotas.map((c) => [c.uf, c]));
  const pendentes = ESTADOS.flatMap((estado) => {
    const cota = cotaPorUf.get(estado.uf);
    if (!cota || cota.valor <= 0) return [];
    const r = resumirCota(cota);
    return r.status === "QUITADO" ? [] : [{ estado, cota, resumo: r }];
  });

  const acrescimo = exercicio.acrescimoPercentual;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Acompanhamento de inadimplentes ({pendentes.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {pendentes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todos os estados quitaram a contribuição de {exercicio.ano}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">
                    Até {formatarData(exercicio.prazoIntegral)}
                  </TableHead>
                  <TableHead className="text-right">
                    Até {formatarData(exercicio.prazoParcelado)} (+{acrescimo}%)
                  </TableHead>
                  <TableHead className="text-right">Já pago</TableHead>
                  <TableHead className="text-right">Falta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendentes.map(({ estado, cota, resumo }) => (
                  <TableRow
                    key={estado.uf}
                    className="cursor-pointer"
                    onClick={() => onSelecionar(estado.uf)}
                  >
                    <TableCell>
                      <span className="font-semibold">{estado.uf}</span> · {estado.nome}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatarMoeda(cota.valor)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatarMoeda(valorComAcrescimo(cota.valor, acrescimo))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatarMoeda(resumo.pago)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-red-600">
                      {formatarMoeda(resumo.falta)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default Inadimplentes;
