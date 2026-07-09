"use client";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
  CollisionDetection,
} from "@dnd-kit/core";
import { useState, useCallback } from "react";
import { toast } from "sonner";
import { Categoria } from "@/app/_lib/types";
import { DraggableCategory } from "./draggable-category";
import { CategoryDropZone } from "./category-drop-zone";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/app/_components/ui/card";
import { Button } from "@/app/_components/ui/button";
import { Input } from "@/app/_components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { Pencil, Plus, Trash2, Loader2 } from "lucide-react";
import {
  GrupoReceita,
  criarGrupoReceita,
  renomearGrupoReceita,
  excluirGrupoReceita,
  salvarOrganizacaoReceitas,
} from "@/app/_actions/grupo-receita-actions";

// Categoria dentro de um grupo, com o ano-alvo (exercício) escolhido: a soma
// das colunas da própria categoria vai inteira para a barra deste ano. Null =
// soma por coluna/ano-calendário (categorias sem ano definido).
export type CategoriaComAno = Categoria & { ano: number | null };

export interface GrupoReceitaComCategorias {
  id: string;
  nome: string;
  cor: string;
  categorias: CategoriaComAno[];
}

interface ReceitaGroupManagerProps {
  categorias: Categoria[];
  initialGrupos: GrupoReceita[];
  onGruposChange?: (grupos: GrupoReceitaComCategorias[]) => void;
}

const PALETA = [
  "#11224d",
  "#4c9ab3",
  "#2f6bc8",
  "#c55a11",
  "#256a67",
  "#8891a0",
  "#4642e3",
  "#b23a48",
];

// Detecta o ano de um sufixo "- AAAA" no fim do nome (ex.: "Contribuição... -
// 2025"). Nomes com faixa (ex.: "... 2025/2026") não casam → null.
function detectarAno(nome: string): number | null {
  const m = nome.match(/-\s*(\d{4})\s*$/);
  return m ? Number(m[1]) : null;
}

// Anos oferecidos no seletor (em torno do ano atual).
const ANO_BASE = new Date().getFullYear();
const ANO_OPCOES = [
  ANO_BASE + 1,
  ANO_BASE,
  ANO_BASE - 1,
  ANO_BASE - 2,
  ANO_BASE - 3,
  ANO_BASE - 4,
];

export function ReceitaGroupManager({
  categorias,
  initialGrupos,
  onGruposChange,
}: ReceitaGroupManagerProps) {
  const [isPending, setIsPending] = useState(false);

  const [grupos, setGrupos] = useState<GrupoReceitaComCategorias[]>(() =>
    initialGrupos.map((g) => ({
      id: g.id,
      nome: g.nome,
      cor: g.cor,
      categorias: g.categorias
        .map((gc) => {
          const cat = categorias.find((c) => c.id === gc.contaAzulCategoryId);
          return cat ? { ...cat, ano: gc.ano } : null;
        })
        .filter(Boolean) as CategoriaComAno[],
    }))
  );

  const [activeCategoria, setActiveCategoria] = useState<Categoria | null>(
    null
  );

  const [formOpen, setFormOpen] = useState(false);
  const [formNome, setFormNome] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const categoriasNaoAgrupadas = categorias.filter(
    (cat) => !grupos.some((g) => g.categorias.some((c) => c.id === cat.id))
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  }, []);

  // Persiste as associações categoria→grupo (com o ano) e notifica o dashboard.
  const persistirAssociacoes = useCallback(
    async (novosGrupos: GrupoReceitaComCategorias[]) => {
      onGruposChange?.(novosGrupos);
      setIsPending(true);
      const payload = novosGrupos.map((g) => ({
        groupId: g.id,
        categorias: g.categorias.map((c) => ({
          contaAzulCategoryId: c.id,
          ano: c.ano,
        })),
      }));
      try {
        const result = await salvarOrganizacaoReceitas(payload);
        if (result.success) toast.success("Organização de receitas salva!");
        else toast.error(result.message ?? "Erro ao salvar organização");
      } catch (error) {
        console.error("[ReceitaGroupManager] persistir:", error);
        toast.error("Erro ao salvar organização");
      } finally {
        setIsPending(false);
      }
    },
    [onGruposChange]
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const categoria = event.active.data.current?.categoria as Categoria;
    if (categoria) setActiveCategoria(categoria);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveCategoria(null);
      if (!over || active.id === over.id) return;

      const categoriaId = active.id as string;
      const grupoDestinoId = over.id as string;

      const categoriaArrastada =
        categorias.find((c) => c.id === categoriaId) ||
        grupos.flatMap((g) => g.categorias).find((c) => c.id === categoriaId);
      if (!categoriaArrastada) return;

      // Preserva o ano se a categoria já estava num grupo; senão detecta pelo nome.
      const existente = grupos
        .flatMap((g) => g.categorias)
        .find((c) => c.id === categoriaId);
      const anoInicial = existente
        ? existente.ano
        : detectarAno(categoriaArrastada.nome);
      const categoriaComAno: CategoriaComAno = {
        ...categoriaArrastada,
        ano: anoInicial,
      };

      const grupoOrigem = grupos.find((g) =>
        g.categorias.some((c) => c.id === categoriaId)
      );

      let novosGrupos = [...grupos];
      if (grupoOrigem) {
        novosGrupos = novosGrupos.map((g) =>
          g.id === grupoOrigem.id
            ? {
                ...g,
                categorias: g.categorias.filter((c) => c.id !== categoriaId),
              }
            : g
        );
      }
      novosGrupos = novosGrupos.map((g) =>
        g.id === grupoDestinoId
          ? { ...g, categorias: [...g.categorias, categoriaComAno] }
          : g
      );

      setGrupos(novosGrupos);
      persistirAssociacoes(novosGrupos);
    },
    [categorias, grupos, persistirAssociacoes]
  );

  const handleRemoveCategoria = useCallback(
    (categoriaId: string) => {
      const novosGrupos = grupos.map((g) => ({
        ...g,
        categorias: g.categorias.filter((c) => c.id !== categoriaId),
      }));
      setGrupos(novosGrupos);
      persistirAssociacoes(novosGrupos);
    },
    [grupos, persistirAssociacoes]
  );

  const handleAnoChange = useCallback(
    (categoriaId: string, ano: number | null) => {
      const novosGrupos = grupos.map((g) => ({
        ...g,
        categorias: g.categorias.map((c) =>
          c.id === categoriaId ? { ...c, ano } : c
        ),
      }));
      setGrupos(novosGrupos);
      persistirAssociacoes(novosGrupos);
    },
    [grupos, persistirAssociacoes]
  );

  // ---- CRUD de grupos ----
  const abrirCriar = () => {
    setEditingId(null);
    setFormNome("");
    setFormOpen(true);
  };

  const abrirRenomear = (id: string, nome: string) => {
    setEditingId(id);
    setFormNome(nome);
    setFormOpen(true);
  };

  const handleSubmitForm = useCallback(async () => {
    const nome = formNome.trim();
    if (!nome) {
      toast.error("Informe um nome para o grupo.");
      return;
    }
    setIsPending(true);
    try {
      if (editingId) {
        const result = await renomearGrupoReceita(editingId, nome);
        if (!result.success) {
          toast.error(result.message ?? "Erro ao renomear");
          return;
        }
        const novos = grupos.map((g) =>
          g.id === editingId ? { ...g, nome } : g
        );
        setGrupos(novos);
        onGruposChange?.(novos);
        toast.success("Grupo renomeado!");
      } else {
        const cor = PALETA[grupos.length % PALETA.length];
        const result = await criarGrupoReceita(nome, cor);
        if (!result.success || !result.grupo) {
          toast.error(result.message ?? "Erro ao criar grupo");
          return;
        }
        const novos = [
          ...grupos,
          {
            id: result.grupo.id,
            nome: result.grupo.nome,
            cor: result.grupo.cor,
            categorias: [] as CategoriaComAno[],
          },
        ];
        setGrupos(novos);
        onGruposChange?.(novos);
        toast.success("Grupo criado!");
      }
      setFormOpen(false);
    } catch (error) {
      console.error("[ReceitaGroupManager] submit form:", error);
      toast.error("Erro ao salvar grupo");
    } finally {
      setIsPending(false);
    }
  }, [editingId, formNome, grupos, onGruposChange]);

  const handleExcluir = useCallback(async () => {
    if (!deleteId) return;
    setIsPending(true);
    try {
      const result = await excluirGrupoReceita(deleteId);
      if (!result.success) {
        toast.error(result.message ?? "Erro ao excluir grupo");
        return;
      }
      const novos = grupos.filter((g) => g.id !== deleteId);
      setGrupos(novos);
      onGruposChange?.(novos);
      toast.success("Grupo excluído!");
      setDeleteId(null);
    } catch (error) {
      console.error("[ReceitaGroupManager] excluir:", error);
      toast.error("Erro ao excluir grupo");
    } finally {
      setIsPending(false);
    }
  }, [deleteId, grupos, onGruposChange]);

  // Seletor de ano-alvo por categoria, renderizado dentro do chip do grupo.
  const renderSeletorAno = useCallback(
    (categoria: Categoria) => {
      const cat = grupos
        .flatMap((g) => g.categorias)
        .find((c) => c.id === categoria.id);
      return (
        <select
          value={cat?.ano ?? ""}
          onChange={(e) =>
            handleAnoChange(
              String(categoria.id),
              e.target.value ? Number(e.target.value) : null
            )
          }
          onClick={(e) => e.stopPropagation()}
          className="ml-1 rounded border bg-white px-1 py-0.5 text-[11px]"
          title="Ano da barra que recebe a soma desta categoria"
        >
          <option value="">— ano</option>
          {ANO_OPCOES.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      );
    },
    [grupos, handleAnoChange]
  );

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  Categorias Disponíveis
                  {isPending && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={abrirCriar}
                  className="h-8"
                  disabled={isPending}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Novo grupo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {categoriasNaoAgrupadas.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Todas as categorias foram agrupadas!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categoriasNaoAgrupadas.map((categoria) => (
                    <DraggableCategory
                      key={categoria.id}
                      categoria={categoria}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {grupos.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Crie um grupo (ex.: &quot;Contribuição de Representatividade
              Institucional&quot;), arraste as categorias &quot;- AAAA&quot; para
              dentro e escolha em qual ano/barra a soma de cada uma entra.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {grupos.map((grupo) => (
                <CategoryDropZone
                  key={grupo.id}
                  id={grupo.id}
                  nome={grupo.nome}
                  cor={grupo.cor}
                  categorias={grupo.categorias}
                  onRemoveCategoria={handleRemoveCategoria}
                  renderCategoriaExtra={renderSeletorAno}
                  headerActions={
                    <>
                      <button
                        type="button"
                        onClick={() => abrirRenomear(grupo.id, grupo.nome)}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        title="Renomear grupo"
                        disabled={isPending}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(grupo.id)}
                        className="text-muted-foreground hover:text-red-500 transition-colors"
                        title="Excluir grupo"
                        disabled={isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  }
                />
              ))}
            </div>
          )}
        </div>

        <DragOverlay>
          {activeCategoria ? (
            <div className="px-3 py-2 rounded-lg border bg-white shadow-lg cursor-grabbing">
              <span className="text-sm font-medium">
                {activeCategoria.nome}
              </span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Diálogo criar/renomear grupo */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Renomear grupo" : "Novo grupo de receita"}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? "Atualize o nome do grupo."
                : "Dê um nome ao grupo. Depois arraste as categorias para dentro dele."}
            </DialogDescription>
          </DialogHeader>
          <Input
            value={formNome}
            onChange={(e) => setFormNome(e.target.value)}
            placeholder="Ex.: Contribuição de Representatividade Institucional"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmitForm();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button onClick={handleSubmitForm} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : editingId ? (
                "Salvar"
              ) : (
                "Criar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo excluir grupo */}
      <Dialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir grupo</DialogTitle>
            <DialogDescription>
              As categorias deste grupo voltarão para &quot;Disponíveis&quot;. O
              grupo será removido. Deseja continuar?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteId(null)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleExcluir}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
