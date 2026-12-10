"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { HistoryIcon, Settings2Icon, Undo2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  getExercicio,
  getExercicioCorrente,
  listarAnosContribuicao,
} from "@/app/_actions/contribuicao-actions";
import { Button } from "@/app/_components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/_components/ui/select";
import ComsefazLoading from "@/app/_components/comsefaz-loading";
import type { Exercicio } from "@/app/_lib/contribuicao/regras";
import ResumoContribuicao from "./resumo-contribuicao";
import TabelaContribuicao from "./tabela-contribuicao";
import Inadimplentes from "./inadimplentes";
import MapaContribuicao from "./mapa-contribuicao";
import DialogEstado from "./dialog-estado";
import DialogPrazos from "./dialog-prazos";

const ContribuicaoPage = () => {
  const [exercicio, setExercicio] = useState<Exercicio | null>(null);
  const [anoCorrente, setAnoCorrente] = useState<number | null>(null);
  const [anos, setAnos] = useState<number[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [ufSelecionada, setUfSelecionada] = useState<string | null>(null);
  const [prazosAbertos, setPrazosAbertos] = useState(false);

  // ano === null: ano corrente (criado na hora se ainda não existir).
  const carregar = useCallback(async (ano: number | null) => {
    setCarregando(true);
    const [res, resAnos] = await Promise.all([
      ano === null ? getExercicioCorrente() : getExercicio(ano),
      listarAnosContribuicao(),
    ]);
    setCarregando(false);

    if (resAnos.success) setAnos(resAnos.data);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    if (!res.data) {
      toast.error(`Não há contribuição cadastrada para ${ano}.`);
      return;
    }
    setExercicio(res.data);
    if (ano === null) setAnoCorrente(res.data.ano);
  }, []);

  useEffect(() => {
    carregar(null);
  }, [carregar]);

  const emHistorico = exercicio !== null && exercicio.ano !== anoCorrente;

  const recarregar = useCallback(
    () => carregar(emHistorico && exercicio ? exercicio.ano : null),
    [carregar, emHistorico, exercicio],
  );

  const anosAnteriores = useMemo(
    () => anos.filter((a) => a !== anoCorrente),
    [anos, anoCorrente],
  );
  const cotaSelecionada = exercicio?.cotas.find((c) => c.uf === ufSelecionada) ?? null;

  if (!exercicio) {
    return carregando ? <ComsefazLoading /> : null;
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            Contribuição de Representatividade · Exercício {exercicio.ano}
          </h2>
          <p className="text-sm text-muted-foreground">
            Clique em um estado, no mapa ou na tabela, para registrar um pagamento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setPrazosAbertos(true)}>
            <Settings2Icon className="h-4 w-4" /> Prazos
          </Button>
          {emHistorico ? (
            <Button variant="outline" onClick={() => carregar(null)}>
              <Undo2Icon className="h-4 w-4" /> Voltar para {anoCorrente}
            </Button>
          ) : (
            <Select
              disabled={anosAnteriores.length === 0}
              onValueChange={(valor) => carregar(Number(valor))}
            >
              <SelectTrigger className="w-[180px] gap-2">
                <HistoryIcon className="h-4 w-4" />
                <SelectValue
                  placeholder={anosAnteriores.length ? "Histórico" : "Sem histórico"}
                />
              </SelectTrigger>
              <SelectContent>
                {anosAnteriores.map((ano) => (
                  <SelectItem key={ano} value={String(ano)}>
                    {ano}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {emHistorico && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Você está vendo o histórico de {exercicio.ano}.
        </div>
      )}

      <ResumoContribuicao exercicio={exercicio} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <MapaContribuicao exercicio={exercicio} onSelecionar={setUfSelecionada} />
        <TabelaContribuicao exercicio={exercicio} onSelecionar={setUfSelecionada} />
      </div>

      <Inadimplentes exercicio={exercicio} onSelecionar={setUfSelecionada} />

      <DialogEstado
        exercicio={exercicio}
        cota={cotaSelecionada}
        onFechar={() => setUfSelecionada(null)}
        onAlterado={recarregar}
      />
      <DialogPrazos
        exercicio={exercicio}
        aberto={prazosAbertos}
        onFechar={() => setPrazosAbertos(false)}
        onAlterado={recarregar}
      />
    </div>
  );
};

export default ContribuicaoPage;
