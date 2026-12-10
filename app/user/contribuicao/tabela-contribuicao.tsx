import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_components/ui/table";
import { ESTADOS, getRegiao } from "@/app/_lib/contribuicao/estados";
import {
  formatarData,
  formatarMoeda,
  resumirCota,
  resumirExercicio,
  type Exercicio,
  type Modalidade,
  type StatusCota,
} from "@/app/_lib/contribuicao/regras";

interface TabelaContribuicaoProps {
  exercicio: Exercicio;
  onSelecionar: (uf: string) => void;
}

const STATUS: Record<StatusCota, { rotulo: string; classe: string }> = {
  QUITADO: { rotulo: "Quitado", classe: "bg-emerald-100 text-emerald-800" },
  PARCIAL: { rotulo: "Parcial", classe: "bg-amber-100 text-amber-800" },
  PENDENTE: { rotulo: "Pendente", classe: "bg-red-100 text-red-700" },
};

const valorOuTraco = (valor: number): string => (valor > 0 ? formatarMoeda(valor) : "–");

const TabelaContribuicao = ({ exercicio, onSelecionar }: TabelaContribuicaoProps) => {
  const cotaPorUf = new Map(exercicio.cotas.map((c) => [c.uf, c]));
  const total = resumirExercicio(exercicio);
  const prazo = (iso: string) => formatarData(iso).slice(0, 5);

  const colunas: { modalidade: Modalidade; titulo: string }[] = [
    { modalidade: "INTEGRAL", titulo: `Integral até ${prazo(exercicio.prazoIntegral)}` },
    { modalidade: "PARCELADO", titulo: `Parcelado até ${prazo(exercicio.prazoParcelado)}` },
    { modalidade: "ATE_PRAZO_FINAL", titulo: `Até ${prazo(exercicio.prazoFinal)}` },
    { modalidade: "APOS_PRAZO", titulo: "Após o prazo" },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table className="text-xs">
        <TableHeader>
          <TableRow className="bg-slate-100">
            <TableHead>Sigla</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Cota</TableHead>
            {colunas.map((c) => (
              <TableHead key={c.modalidade} className="text-right">
                {c.titulo}
              </TableHead>
            ))}
            <TableHead>Data pgto.</TableHead>
            <TableHead>Situação</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ESTADOS.map((estado) => {
            const cota = cotaPorUf.get(estado.uf);
            if (!cota) return null;
            const r = resumirCota(cota);
            const cor = getRegiao(estado.regiao).cor;
            return (
              <TableRow
                key={estado.uf}
                className="cursor-pointer"
                onClick={() => onSelecionar(estado.uf)}
              >
                <TableCell className="py-1 font-semibold" style={{ backgroundColor: cor }}>
                  {estado.uf}
                </TableCell>
                <TableCell className="py-1" style={{ backgroundColor: cor }}>
                  {estado.nome}
                </TableCell>
                <TableCell className="py-1 text-right tabular-nums">
                  {formatarMoeda(cota.valor)}
                </TableCell>
                {colunas.map((c) => (
                  <TableCell key={c.modalidade} className="py-1 text-right tabular-nums">
                    {valorOuTraco(r.porModalidade[c.modalidade])}
                  </TableCell>
                ))}
                <TableCell className="py-1">
                  {r.ultimaData ? formatarData(r.ultimaData) : "–"}
                </TableCell>
                <TableCell className="py-1">
                  <span className={`rounded px-2 py-0.5 ${STATUS[r.status].classe}`}>
                    {STATUS[r.status].rotulo}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow className="font-semibold">
            <TableCell colSpan={2}>Total geral</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatarMoeda(total.previsto)}
            </TableCell>
            {colunas.map((c) => (
              <TableCell key={c.modalidade} className="text-right tabular-nums">
                {formatarMoeda(total.porModalidade[c.modalidade])}
              </TableCell>
            ))}
            <TableCell colSpan={2} className="tabular-nums">
              Recebido: {formatarMoeda(total.pago)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
};

export default TabelaContribuicao;
