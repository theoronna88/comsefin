"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { registrarPagamento } from "@/app/_actions/contribuicao-actions";
import { Button } from "@/app/_components/ui/button";
import { Input } from "@/app/_components/ui/input";
import { Label } from "@/app/_components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/_components/ui/select";
import {
  hojeIso,
  isModalidade,
  lerValor,
  MODALIDADES,
  ROTULO_MODALIDADE,
  sugerirModalidade,
  valorParaCampo,
  type Cota,
  type Exercicio,
  type Modalidade,
} from "@/app/_lib/contribuicao/regras";

interface FormPagamentoProps {
  exercicio: Exercicio;
  cota: Cota;
  faltaSugerida: number;
  onRegistrado: () => Promise<void>;
}

const FormPagamento = ({ exercicio, cota, faltaSugerida, onRegistrado }: FormPagamentoProps) => {
  const dataInicial = hojeIso();
  const [valor, setValor] = useState(faltaSugerida > 0 ? valorParaCampo(faltaSugerida) : "");
  const [data, setData] = useState(dataInicial);
  const [modalidade, setModalidade] = useState<Modalidade>(
    sugerirModalidade(dataInicial, exercicio),
  );
  const [modalidadeManual, setModalidadeManual] = useState(false);
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  const mudarData = (novaData: string) => {
    setData(novaData);
    if (!modalidadeManual && novaData) setModalidade(sugerirModalidade(novaData, exercicio));
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const valorNumero = lerValor(valor);
    if (valorNumero === null || valorNumero <= 0) {
      toast.error("Informe um valor válido, por exemplo 168.750,00.");
      return;
    }
    if (!data) {
      toast.error("Informe a data do pagamento.");
      return;
    }
    setSalvando(true);
    const res = await registrarPagamento({
      cotaId: cota.id,
      valor: valorNumero,
      dataPagamento: data,
      modalidade,
      observacao: observacao.trim() || undefined,
    });
    setSalvando(false);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success(`Pagamento de ${cota.uf} registrado.`);
    await onRegistrado();
  };

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-md border bg-slate-50 p-3">
      <h3 className="text-sm font-semibold">Registrar pagamento</h3>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="valor-pagamento">Valor (R$)</Label>
          <Input
            id="valor-pagamento"
            inputMode="decimal"
            placeholder="168.750,00"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="data-pagamento">Data do pagamento</Label>
          <Input
            id="data-pagamento"
            type="date"
            value={data}
            onChange={(e) => mudarData(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label>Modalidade</Label>
        <Select
          value={modalidade}
          onValueChange={(v) => {
            if (!isModalidade(v)) return;
            setModalidade(v);
            setModalidadeManual(true);
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODALIDADES.map((m) => (
              <SelectItem key={m} value={m}>
                {ROTULO_MODALIDADE[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="obs-pagamento">Observação (opcional)</Label>
        <Input
          id="obs-pagamento"
          maxLength={500}
          placeholder="Ex.: 1ª parcela"
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Registrar pagamento"}
        </Button>
      </div>
    </form>
  );
};

export default FormPagamento;
