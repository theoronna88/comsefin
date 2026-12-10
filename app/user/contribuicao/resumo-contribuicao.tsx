import { Card, CardContent } from "@/app/_components/ui/card";
import {
  formatarMoeda,
  resumirExercicio,
  type Exercicio,
} from "@/app/_lib/contribuicao/regras";

interface ResumoContribuicaoProps {
  exercicio: Exercicio;
}

interface Indicador {
  rotulo: string;
  valor: string;
  detalhe?: string;
  cor?: string;
}

const ResumoContribuicao = ({ exercicio }: ResumoContribuicaoProps) => {
  const r = resumirExercicio(exercicio);
  const percentual = r.previsto > 0 ? Math.round((r.pago / r.previsto) * 100) : 0;

  const indicadores: Indicador[] = [
    { rotulo: "Previsto no exercício", valor: formatarMoeda(r.previsto) },
    {
      rotulo: "Recebido",
      valor: formatarMoeda(r.pago),
      detalhe: `${percentual}% do previsto`,
      cor: "text-emerald-700",
    },
    { rotulo: "Falta receber", valor: formatarMoeda(r.falta), cor: "text-red-600" },
    {
      rotulo: "Estados quitados",
      valor: `${r.quitados} de ${r.totalEstados}`,
      detalhe: `${r.totalEstados - r.quitados} pendente(s)`,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {indicadores.map((i) => (
        <Card key={i.rotulo}>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">{i.rotulo}</p>
            <p className={`text-2xl font-semibold tabular-nums ${i.cor ?? ""}`}>{i.valor}</p>
            {i.detalhe && <p className="text-xs text-muted-foreground">{i.detalhe}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default ResumoContribuicao;
