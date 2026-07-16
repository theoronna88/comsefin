import { Pie, PieChart, ResponsiveContainer, Cell } from "recharts";
import LoadingComsefaz from "@/app/_components/comsefaz-loading";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/app/_components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent,
} from "@/app/_components/ui/chart";

interface PieChartProps {
  searching: boolean;
  chartConfig: Record<
    string,
    {
      label: string;
      color: string;
      value: number;
    }
  >;
  title?: string;
}

const RADIAN = Math.PI / 180;

export interface SliceDatum {
  label: string;
  fill: string;
  value: number;
}

// Camada única de rótulos com ANTI-COLISÃO.
//
// O Recharts desenha cada rótulo isoladamente, sem saber dos vizinhos — por
// isso rótulos de fatias pequenas adjacentes se sobrepõem. Aqui desenhamos a
// camada inteira de uma vez (na primeira fatia, index === 0): reconstruímos o
// ângulo médio de cada fatia, separamos por lado (esquerda/direita) e, dentro
// de cada coluna, empurramos verticalmente os rótulos que colidiriam até
// respeitarem um espaçamento mínimo. A leader line acompanha o rótulo até a
// posição ajustada — nenhum rótulo fica escondido e nenhum se sobrepõe.
export const PieLabelsLayer = (props: {
  cx?: number;
  cy?: number;
  outerRadius?: number;
  index?: number;
  data?: SliceDatum[];
  total?: number;
}) => {
  const {
    cx = 0,
    cy = 0,
    outerRadius = 0,
    index = 0,
    data = [],
    total = 0,
  } = props;

  // desenha a camada inteira uma única vez
  if (index !== 0 || total <= 0) return null;

  const LABEL_GAP = 18; // distância radial do cotovelo além da borda da fatia
  const COL_OFFSET = 10; // trecho horizontal até a coluna de texto
  const MIN_GAP = 15; // espaçamento vertical mínimo entre rótulos (px)

  // 1) reconstrói o ângulo médio de cada fatia — mesma convenção do Recharts
  //    (startAngle 0, varre 360°, na ordem dos dados).
  let acc = 0;
  const slices = data
    .map((d) => {
      const frac = d.value / total;
      const start = acc * 360;
      const end = (acc + frac) * 360;
      acc += frac;
      const mid = (start + end) / 2;
      const cos = Math.cos(-mid * RADIAN);
      const sin = Math.sin(-mid * RADIAN);
      const isRight = cos >= 0;
      return {
        label: d.label,
        value: d.value,
        frac,
        isRight,
        // ponto na borda da fatia (início da linha)
        sx: cx + outerRadius * cos,
        sy: cy + outerRadius * sin,
        // cotovelo radial
        mx: cx + (outerRadius + LABEL_GAP) * cos,
        my: cy + (outerRadius + LABEL_GAP) * sin,
        // coluna de texto (x fixo por lado)
        lx: cx + (isRight ? 1 : -1) * (outerRadius + LABEL_GAP + COL_OFFSET),
        // y ideal do rótulo (antes de resolver colisão)
        idealY: cy + (outerRadius + LABEL_GAP) * sin,
      };
    })
    .filter((s) => s.value > 0);

  // 2) resolve colisões dentro de cada coluna: ordena por y, empurra para baixo
  //    e depois reequilibra para cima mantendo o espaçamento mínimo.
  const resolveColumn = <T extends { idealY: number }>(col: T[]) => {
    const sorted = [...col].sort((a, b) => a.idealY - b.idealY);
    const ys = sorted.map((p) => p.idealY);
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - ys[i - 1] < MIN_GAP) ys[i] = ys[i - 1] + MIN_GAP;
    }
    for (let i = ys.length - 2; i >= 0; i--) {
      if (ys[i + 1] - ys[i] < MIN_GAP) ys[i] = ys[i + 1] - MIN_GAP;
    }
    return sorted.map((p, i) => ({ ...p, ly: ys[i] }));
  };

  const rightCol = resolveColumn(slices.filter((s) => s.isRight));
  const leftCol = resolveColumn(slices.filter((s) => !s.isRight));
  const labels = [...rightCol, ...leftCol];

  return (
    <g>
      {labels.map((p, i) => (
        <g key={i}>
          <path
            d={`M${p.sx},${p.sy}L${p.mx},${p.my}L${p.lx},${p.ly}`}
            stroke="#94a3b8"
            strokeWidth={1}
            fill="none"
          />
          <text
            x={p.lx + (p.isRight ? 4 : -4)}
            y={p.ly}
            textAnchor={p.isRight ? "start" : "end"}
            dominantBaseline="central"
            className="fill-foreground text-xs font-bold"
          >
            {`${(p.frac * 100).toFixed(1)}%`}
          </text>
        </g>
      ))}
    </g>
  );
};

// Legenda customizada: cor + nome + PERCENTUAL de cada categoria. Conteúdo
// estático (não depende de hover), então aparece também na exportação p/ PDF.
const PieLegendContent = ({
  data,
  total,
}: {
  data: SliceDatum[];
  total: number;
}) => {
  return (
    <div className="flex flex-col items-start gap-2 pl-2 text-sm">
      {data.map((item, index) => {
        const percent = total > 0 ? (item.value / total) * 100 : 0;
        return (
          <div key={index} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: item.fill }}
            />
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-semibold text-foreground">
              {percent.toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
};

const PieChartCard = ({ searching, chartConfig, title }: PieChartProps) => {
  const chartData = Object.values(chartConfig).map((item) => ({
    label: item.label,
    fill: item.color,
    value: item.value,
  }));

  const totalGeral = chartData.reduce((acc, item) => acc + item.value, 0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-center">{title || " "}</CardTitle>
        <p className="text-center text-sm text-muted-foreground">
          Total Geral:{" "}
          <span className="font-semibold text-primary">
            {totalGeral.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </span>
        </p>
      </CardHeader>
      <CardContent>
        {searching ? (
          <LoadingComsefaz width={150} height={150} />
        ) : (
          <ChartContainer
            config={chartConfig}
            className="mx-auto h-[400px] w-full"
          >
            <ResponsiveContainer>
              <PieChart
                className="[&_.recharts-sector]:stroke-white
              [&_.recharts-sector]:stroke-2
              "
              >
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => {
                        const v = Number(value);
                        const pct =
                          totalGeral > 0
                            ? ((v / totalGeral) * 100).toFixed(1)
                            : "0.0";
                        return `${v.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })} (${pct}%)`;
                      }}
                    />
                  }
                />
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  outerRadius="70%"
                  labelLine={false}
                  label={
                    <PieLabelsLayer data={chartData} total={totalGeral} />
                  }
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.fill}
                      stroke="none"
                    />
                  ))}
                </Pie>
                <ChartLegend
                  content={
                    <PieLegendContent data={chartData} total={totalGeral} />
                  }
                  layout="vertical"
                  verticalAlign="middle"
                  align="right"
                  className="flex-col items-start gap-2"
                />
              </PieChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
};

export default PieChartCard;
