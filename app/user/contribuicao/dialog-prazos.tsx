"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { atualizarPrazos } from "@/app/_actions/contribuicao-actions";
import { Button } from "@/app/_components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { Input } from "@/app/_components/ui/input";
import { Label } from "@/app/_components/ui/label";
import type { Exercicio, Prazos } from "@/app/_lib/contribuicao/regras";

interface DialogPrazosProps {
  exercicio: Exercicio;
  aberto: boolean;
  onFechar: () => void;
  onAlterado: () => Promise<void>;
}

interface CampoData {
  chave: "prazoIntegral" | "prazoParcelado" | "prazoFinal";
  rotulo: string;
}

const CAMPOS: CampoData[] = [
  { chave: "prazoIntegral", rotulo: "Pagamento integral até" },
  { chave: "prazoParcelado", rotulo: "Pagamento parcelado até" },
  { chave: "prazoFinal", rotulo: "Prazo final" },
];

const extrairPrazos = (e: Exercicio): Prazos => ({
  prazoIntegral: e.prazoIntegral,
  prazoParcelado: e.prazoParcelado,
  prazoFinal: e.prazoFinal,
  acrescimoPercentual: e.acrescimoPercentual,
});

const DialogPrazos = ({ exercicio, aberto, onFechar, onAlterado }: DialogPrazosProps) => {
  const [prazos, setPrazos] = useState<Prazos>(() => extrairPrazos(exercicio));
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) setPrazos(extrairPrazos(exercicio));
  }, [aberto, exercicio]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    const res = await atualizarPrazos({ exercicioId: exercicio.id, ...prazos });
    setSalvando(false);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success("Prazos salvos.");
    onFechar();
    await onAlterado();
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Prazos do exercício {exercicio.ano}</DialogTitle>
            <DialogDescription>
              Usados nos títulos das colunas, na sugestão de modalidade e no valor com
              acréscimo dos inadimplentes.
            </DialogDescription>
          </DialogHeader>

          {CAMPOS.map((c) => (
            <div key={c.chave} className="space-y-1">
              <Label htmlFor={c.chave}>{c.rotulo}</Label>
              <Input
                id={c.chave}
                type="date"
                value={prazos[c.chave]}
                onChange={(e) => setPrazos({ ...prazos, [c.chave]: e.target.value })}
              />
            </div>
          ))}
          <div className="space-y-1">
            <Label htmlFor="acrescimo">Acréscimo após o prazo integral (%)</Label>
            <Input
              id="acrescimo"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={prazos.acrescimoPercentual}
              onChange={(e) =>
                setPrazos({ ...prazos, acrescimoPercentual: Number(e.target.value) })
              }
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DialogPrazos;
