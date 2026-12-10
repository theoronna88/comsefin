"use client";

import { useState } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { atualizarCota, excluirPagamento } from "@/app/_actions/contribuicao-actions";
import { Button } from "@/app/_components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { Input } from "@/app/_components/ui/input";
import { Label } from "@/app/_components/ui/label";
import { getEstado } from "@/app/_lib/contribuicao/estados";
import {
  formatarData,
  formatarMoeda,
  lerValor,
  resumirCota,
  ROTULO_MODALIDADE,
  valorParaCampo,
  type Cota,
  type Exercicio,
} from "@/app/_lib/contribuicao/regras";
import FormPagamento from "./form-pagamento";

interface DialogEstadoProps {
  exercicio: Exercicio;
  cota: Cota | null;
  onFechar: () => void;
  onAlterado: () => Promise<void>;
}

const DialogEstado = ({ exercicio, cota, onFechar, onAlterado }: DialogEstadoProps) => {
  const [editandoCota, setEditandoCota] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  if (!cota) return null;
  const estado = getEstado(cota.uf);
  const resumo = resumirCota(cota);

  const fechar = () => {
    setEditandoCota(null);
    setConfirmarExclusao(null);
    onFechar();
  };

  const salvarCota = async () => {
    const valor = lerValor(editandoCota ?? "");
    if (valor === null) {
      toast.error("Valor de cota inválido.");
      return;
    }
    setSalvando(true);
    const res = await atualizarCota(cota.id, valor);
    setSalvando(false);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success("Cota atualizada.");
    setEditandoCota(null);
    await onAlterado();
  };

  const excluir = async (id: string) => {
    if (confirmarExclusao !== id) {
      setConfirmarExclusao(id);
      return;
    }
    setSalvando(true);
    const res = await excluirPagamento(id);
    setSalvando(false);
    setConfirmarExclusao(null);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success("Pagamento excluído.");
    await onAlterado();
  };

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {cota.uf} · {estado?.nome ?? cota.uf}
          </DialogTitle>
          <DialogDescription>
            Exercício {exercicio.ano} · pago {formatarMoeda(resumo.pago)} · falta{" "}
            {formatarMoeda(resumo.falta)}
          </DialogDescription>
        </DialogHeader>

        <section className="flex items-end gap-2">
          {editandoCota === null ? (
            <>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Cota do exercício</p>
                <p className="text-lg font-semibold">{formatarMoeda(cota.valor)}</p>
              </div>
              <Button variant="outline" onClick={() => setEditandoCota(valorParaCampo(cota.valor))}>
                Alterar cota
              </Button>
            </>
          ) : (
            <>
              <div className="flex-1 space-y-1">
                <Label htmlFor="cota">Cota do exercício (R$)</Label>
                <Input
                  id="cota"
                  inputMode="decimal"
                  value={editandoCota}
                  onChange={(e) => setEditandoCota(e.target.value)}
                />
              </div>
              <Button variant="ghost" onClick={() => setEditandoCota(null)}>
                Cancelar
              </Button>
              <Button onClick={salvarCota} disabled={salvando}>
                Salvar
              </Button>
            </>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Pagamentos</h3>
          {cota.pagamentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
          ) : (
            <ul className="divide-y rounded-md border text-sm">
              {cota.pagamentos.map((p) => (
                <li key={p.id} className="flex items-center gap-2 px-3 py-2">
                  <div className="flex-1">
                    <p className="font-medium">
                      {formatarMoeda(p.valor)} · {formatarData(p.dataPagamento)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {ROTULO_MODALIDADE[p.modalidade]}
                      {p.observacao ? ` · ${p.observacao}` : ""}
                    </p>
                  </div>
                  <Button
                    variant={confirmarExclusao === p.id ? "destructive" : "ghost"}
                    size="sm"
                    disabled={salvando}
                    onClick={() => excluir(p.id)}
                  >
                    {confirmarExclusao === p.id ? "Confirmar exclusão" : <Trash2Icon className="h-4 w-4" />}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <FormPagamento
          key={`${cota.id}-${cota.pagamentos.length}`}
          exercicio={exercicio}
          cota={cota}
          faltaSugerida={resumo.falta}
          onRegistrado={onAlterado}
        />
      </DialogContent>
    </Dialog>
  );
};

export default DialogEstado;
