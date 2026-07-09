"use client";
import { useEffect, useState, useCallback, useMemo } from "react";

import { SearchIcon } from "lucide-react";
import { getCategorias, getCentroCusto } from "@/app/api/api";
import { Label } from "@/app/_components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/_components/ui/select";
import { Button } from "@/app/_components/ui/button";

import { toast } from "sonner";
import { fetchingReceitasComFiltros } from "@/app/_actions/receita-actions";
import {
  Categoria,
  CentroCusto,
  GrupoDespesa,
  GRUPOS_DESPESAS_GRUPOPNG,
} from "@/app/_lib/types";
import { Checkbox } from "@/app/_components/ui/checkbox";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/app/_components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/_components/ui/card";
import YearVsYearCategory from "@/app/_components/graphs/year-vs-year-category";
import { PercentualCategoriasPie } from "@/app/_components/percentual-categorias-pie";
import { fetchingDespesasComFiltros } from "@/app/_actions/despesa-actions";
import {
  CategoryGroupManager,
  ReceitaGroupManager,
  GrupoReceitaComCategorias,
} from "@/app/_components/drag-drop";
import { GruposDespesasChart } from "@/app/_components/graphs/grupos-despesas-chart";
import { OrcamentoVsRealizadoChart } from "@/app/_components/graphs/orcamento-vs-realizado-chart";
import { fetchBudget } from "@/app/_actions/orcamento-actions";
import { Orcamento } from "@/app/_lib/types";
import { useAsyncAction } from "@/app/_hooks/use-async-action";
import { getOrganizacaoCategorias } from "@/app/_actions/categoria-actions";
import {
  getGruposReceita,
  GrupoReceita,
} from "@/app/_actions/grupo-receita-actions";

// TODO: Acrescentar os outros gráficos de despesas.

interface SelectedCategory {
  id: string | number;
  nome: string;
}

interface TotalReceitaItem {
  categoriaId: string;
  categoriaNome: string;
  totais?: { pago?: { valor?: number } };
  totaisAnterior?: { pago?: { valor?: number } };
}

interface TotalReceitaAgrupado {
  categoriaId: string;
  categoriaNome: string;
  cor?: string;
  totais: { pago: { valor: number } };
  totaisAnterior: { pago: { valor: number } };
  totalReceitas: number;
}

// Agrega os totais por grupo de receita para o gráfico de barras.
//
// Para cada categoria do grupo:
// - Se tem ANO definido (ex.: "Contribuição... - 2025" → 2025): a soma das
//   DUAS colunas da própria categoria (ano selecionado + atrasado) vai INTEIRA
//   para a barra daquele ano. Assim os recebimentos atrasados ficam no exercício
//   correto (ex.: R$ 676 mil da "- 2025" entram na barra de 2025, não na de 2026).
// - Se NÃO tem ano (ex.: grupo "Teste"): soma por coluna/ano-calendário (a
//   janela atual vai para a barra atual, a anterior para a barra anterior).
// Categorias fora de qualquer grupo continuam aparecendo individualmente.
function agruparTotaisReceita(
  totais: TotalReceitaItem[],
  grupos: GrupoReceitaComCategorias[],
  anoAtual: number
): TotalReceitaAgrupado[] {
  const anoAnterior = anoAtual - 1;
  const usados = new Set<string>();
  const resultado: TotalReceitaAgrupado[] = [];

  for (const grupo of grupos) {
    let atual = 0;
    let anterior = 0;
    let presentes = 0;
    for (const cat of grupo.categorias) {
      const t = totais.find((x) => String(x.categoriaId) === String(cat.id));
      if (!t) continue;
      usados.add(String(cat.id));
      presentes++;

      const janelaAtual = t.totais?.pago?.valor ?? 0;
      const janelaAnterior = t.totaisAnterior?.pago?.valor ?? 0;

      if (cat.ano == null) {
        // Sem ano definido → comportamento por coluna/ano-calendário.
        atual += janelaAtual;
        anterior += janelaAnterior;
      } else {
        // Com ano → soma das duas colunas da própria categoria, inteira na
        // barra do ano escolhido (fora da janela de comparação, ignora).
        const somaCategoria = janelaAtual + janelaAnterior;
        if (cat.ano === anoAtual) atual += somaCategoria;
        else if (cat.ano === anoAnterior) anterior += somaCategoria;
      }
    }
    if (presentes > 0) {
      resultado.push({
        categoriaId: grupo.id,
        categoriaNome: grupo.nome,
        cor: grupo.cor,
        totais: { pago: { valor: atual } },
        totaisAnterior: { pago: { valor: anterior } },
        totalReceitas: atual,
      });
    }
  }

  for (const t of totais) {
    if (!usados.has(String(t.categoriaId))) {
      resultado.push({
        categoriaId: t.categoriaId,
        categoriaNome: t.categoriaNome,
        totais: { pago: { valor: t.totais?.pago?.valor ?? 0 } },
        totaisAnterior: { pago: { valor: t.totaisAnterior?.pago?.valor ?? 0 } },
        totalReceitas: t.totais?.pago?.valor ?? 0,
      });
    }
  }

  return resultado;
}

export default function Page() {
  const [year, setYear] = useState<string>("");
  const [centrosDeCusto, setCentrosDeCusto] = useState<CentroCusto[]>([]);

  const [categoriasReceita, setCategoriasReceita] = useState<Categoria[]>([]);
  const [categoriasDespesa, setCategoriasDespesa] = useState<Categoria[]>([]);

  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [sessionId, setSessionId] = useState<string>("");

  const [selectedReceitasCategories, setSelectedReceitasCategories] = useState<
    SelectedCategory[]
  >([]);
  const [selectedDespesasCategories, setSelectedDespesasCategories] = useState<
    SelectedCategory[]
  >([]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [totaisReceita, setTotaisReceita] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [totaisDespesas, setTotaisDespesas] = useState<any[]>([]);

  // Estado para os grupos de despesas (drag and drop)
  const [gruposDespesas, setGruposDespesas] = useState<GrupoDespesa[]>(() =>
    GRUPOS_DESPESAS_GRUPOPNG.map((g) => ({ ...g, categorias: [] })),
  );

  // Grupos de receita criados pela usuária (persistidos no banco)
  const [gruposReceitaInicial, setGruposReceitaInicial] = useState<
    GrupoReceita[]
  >([]);
  const [gruposReceita, setGruposReceita] = useState<
    GrupoReceitaComCategorias[]
  >([]);

  const [budget, setBudget] = useState<Orcamento | null>(null);

  // Hooks para gerenciar loading dos botões
  const { execute: executeReceitas, isLoading: isLoadingReceitas } =
    useAsyncAction();
  const { execute: executeDespesas, isLoading: isLoadingDespesas } =
    useAsyncAction();

  // Callback quando os grupos mudam
  const handleGroupsChange = useCallback((grupos: GrupoDespesa[]) => {
    setGruposDespesas(grupos);
    // Atualizar as categorias selecionadas baseado nos grupos
    const categoriasAgrupadas = grupos.flatMap((g) =>
      g.categorias.map((c) => ({ id: c.id, nome: c.nome })),
    );
    setSelectedDespesasCategories(categoriasAgrupadas);
  }, []);

  useEffect(() => {
    const fetchCentrosDeCusto = async () => {
      try {
        const res = await getCentroCusto();
        setCentrosDeCusto(res.itens);
      } catch (error) {
        console.error("Erro ao buscar centros de custo:", error);
      }
    };

    const fetchCategorias = async () => {
      try {
        const [resReceitas, resDespesas, organizacaoSalva, gruposReceitaDb] =
          await Promise.all([
            getCategorias("RECEITA"),
            getCategorias("DESPESA"),
            getOrganizacaoCategorias(),
            getGruposReceita(),
          ]);

        setCategoriasReceita(resReceitas.itens);
        setCategoriasDespesa(resDespesas.itens);

        // Monta os grupos de receita (definição + categorias resolvidas)
        setGruposReceitaInicial(gruposReceitaDb);
        setGruposReceita(
          gruposReceitaDb.map((g) => ({
            id: g.id,
            nome: g.nome,
            cor: g.cor,
            categorias: g.categorias
              .map((gc) => {
                const cat = resReceitas.itens.find(
                  (c: Categoria) => c.id === gc.contaAzulCategoryId,
                );
                return cat ? { ...cat, ano: gc.ano } : null;
              })
              .filter(Boolean) as (Categoria & { ano: number | null })[],
          })),
        );

        // Monta os grupos com a organização salva do banco
        if (organizacaoSalva.length > 0) {
          const gruposComCategorias = GRUPOS_DESPESAS_GRUPOPNG.map((grupo) => {
            const categoriasDoGrupo = organizacaoSalva
              .filter((org) => org.grupoId === grupo.id)
              .sort((a, b) => a.ordem - b.ordem)
              .map((org) => {
                const categoria = resDespesas.itens.find(
                  (cat: Categoria) => cat.id === org.contaAzulCategoryId,
                );
                return categoria;
              })
              .filter(Boolean) as Categoria[];

            return {
              ...grupo,
              categorias: categoriasDoGrupo,
            };
          });

          setGruposDespesas(gruposComCategorias);

          // Atualiza as categorias selecionadas
          const categoriasAgrupadas = gruposComCategorias.flatMap((g) =>
            g.categorias.map((c) => ({ id: c.id, nome: c.nome })),
          );
          setSelectedDespesasCategories(categoriasAgrupadas);
        }
      } catch (error) {
        console.error("Erro ao buscar categorias:", error);
      }
    };

    if (!loading) {
      fetchCentrosDeCusto();
      fetchCategorias();
      setLoading(true);
    }
  }, [loading]);

  async function handleOnClick() {
    if (year === "" || year === null) {
      toast.error("Selecione o ano primeiro.");
      return;
    }
    if (selectedReceitasCategories.length === 0) {
      toast.error("Selecione ao menos uma categoria de receita.");
      return;
    }

    executeReceitas(async () => {
      setSearching(true);

      let inicioStr = "";
      let terminoStr = "";
      let inicioStrPrev = "";
      let terminoStrPrev = "";
      if (year) {
        inicioStr = `${year}-01-01`;
        terminoStr = `${year}-12-31`;
        inicioStrPrev = `${Number(year) - 1}-01-01`;
        terminoStrPrev = `${Number(year) - 1}-12-31`;
      } else {
        toast.error("Selecione o ano primeiro.");
        return;
      }

      const temp = await fetchingReceitasComFiltros({
        selectedReceitasCategories: selectedReceitasCategories.map((c) => ({
          id: String(c.id),
          nome: c.nome,
        })),
        inicioStr,
        terminoStr,
        inicioStrPrev,
        terminoStrPrev,
      });
      setTotaisReceita(temp);
      setSearching(false);
    });
  }

  async function fetchBudgetData(year: string) {
    fetchBudget(Number(year))
      .then((data) => {
        setBudget(data);
      })
      .catch((error) => {
        console.error("Erro ao buscar orçamento:", error);
      });
  }

  async function handleOnDespesasClick() {
    executeDespesas(async () => {
      setSearching(true);

      fetchBudgetData(year);

      let inicioStr = "";
      let terminoStr = "";
      let inicioStrPrev = "";
      let terminoStrPrev = "";
      if (year) {
        inicioStr = `${year}-01-01`;
        terminoStr = `${year}-12-31`;
        inicioStrPrev = `${Number(year) - 1}-01-01`;
        terminoStrPrev = `${Number(year) - 1}-12-31`;
      } else {
        toast.error("Selecione o ano primeiro.");
        return;
      }

      const temp = await fetchingDespesasComFiltros({
        selectedDespesasCategories: selectedDespesasCategories.map((c) => ({
          id: String(c.id),
          nome: c.nome,
        })),
        inicioStr,
        terminoStr,
        inicioStrPrev,
        terminoStrPrev,
      });
      setTotaisDespesas(temp);
      setSearching(false);
    });
  }

  // Totais de receita agregados por grupo (alimenta pizza e barras Ano x Ano)
  const totaisReceitaAgrupados = useMemo(
    () => agruparTotaisReceita(totaisReceita, gruposReceita, Number(year)),
    [totaisReceita, gruposReceita, year],
  );

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  useEffect(() => {}, [
    selectedReceitasCategories,
    selectedDespesasCategories,
    centrosDeCusto,
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="flex w-11/12 mx-auto flex-col gap-6">
            <Tabs defaultValue="receitas">
              <TabsList>
                <TabsTrigger value="receitas">Receitas</TabsTrigger>
                <TabsTrigger value="despesas">Despesas</TabsTrigger>
              </TabsList>
              <TabsContent value="receitas">
                <Card>
                  <CardHeader>
                    <CardTitle>Receitas</CardTitle>
                    <CardDescription>
                      Selecione as categorias de receita para visualizar os
                      gráficos comparativos.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                    {/* Seleção de categorias de receita que irão aparecer no gráfico */}
                    <div className="flex flex-1 flex-col p-6 bg-slate-100 rounded-lg w-11/12">
                      <Label className="font-medium mb-4">
                        Categorias de Receita:
                      </Label>
                      <div className="flex flex-wrap gap-4">
                        {categoriasReceita.map((categoria) => (
                          <div
                            key={categoria.id}
                            className="flex items-center gap-2"
                          >
                            <Checkbox
                              id={`receita-${categoria.id}`}
                              checked={selectedReceitasCategories.some(
                                (cat) => cat.id === categoria.id,
                              )}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedReceitasCategories((prev) => [
                                    ...prev,
                                    {
                                      id: categoria.id,
                                      nome: categoria.nome,
                                    },
                                  ]);
                                } else {
                                  setSelectedReceitasCategories((prev) =>
                                    prev.filter(
                                      (cat) => cat.id !== categoria.id,
                                    ),
                                  );
                                }
                              }}
                            />
                            <Label htmlFor={`receita-${categoria.id}`}>
                              {categoria.nome}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Seleção de ano e botão de buscar */}
                    <div className="flex items-end gap-4 p-4 bg-slate-100 rounded-lg w-11/12">
                      <div className="w-48">
                        <Label className="block text-sm font-medium mb-1">
                          Ano:
                        </Label>
                        <Select onValueChange={(value) => setYear(value)}>
                          <SelectTrigger className="border rounded px-2 py-1">
                            <SelectValue placeholder="Selecione o ano" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 5 }).map((_, idx) => {
                              const yearOption = (
                                new Date().getFullYear() - idx
                              ).toString();
                              return (
                                <SelectItem key={yearOption} value={yearOption}>
                                  {yearOption}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        variant="default"
                        onClick={handleOnClick}
                        disabled={
                          selectedReceitasCategories.length === 0 ||
                          isLoadingReceitas
                        }
                      >
                        <SearchIcon className="mr-2 h-4 w-4" />
                        {isLoadingReceitas ? "Buscando..." : "Buscar Receitas"}
                      </Button>
                      {selectedReceitasCategories.length > 0 && (
                        <span className="text-sm text-muted-foreground">
                          {selectedReceitasCategories.length} categorias
                          selecionadas
                        </span>
                      )}
                    </div>
                    {/* Espaço para colocar o gráfico de receitas */}

                    {/* Gráfico Pie Todas as Categorias para ver % de Receitas
                        (mantém as categorias SEM agrupar — a usuária usa esta
                        visão por categoria). */}
                    <div className="w-11/12 p-4 bg-slate-100 rounded-lg flex flex-col gap-2">
                      <PercentualCategoriasPie
                        categorias={totaisReceita}
                        searching={searching}
                        year={year}
                        title="Distribuição de Receitas por Categoria"
                      />
                    </div>

                    {/* Agrupamento de categorias (drag-drop, persistido no
                        banco). Fica ENTRE os gráficos para deixar claro que só
                        afeta o gráfico de barras logo abaixo. */}
                    {categoriasReceita.length > 0 && (
                      <div className="w-11/12 p-4 bg-slate-100 rounded-lg">
                        <Label className="font-medium mb-4 block">
                          Agrupar categorias para o gráfico de barras (opcional):
                        </Label>
                        <ReceitaGroupManager
                          categorias={categoriasReceita}
                          initialGrupos={gruposReceitaInicial}
                          onGruposChange={setGruposReceita}
                        />
                      </div>
                    )}

                    {/* Gráfico Multibar Ano x Ano (usa os totais AGRUPADOS) */}
                    <div className="w-11/12 p-4 bg-slate-100 rounded-lg flex flex-col gap-2">
                      <YearVsYearCategory
                        totaisReceita={totaisReceitaAgrupados}
                        searching={searching}
                        year={year}
                        title="Receitas"
                      />
                    </div>

                    {/* Gráfico Receitas ao longo do Ano - Verificar necessidade depois ! */}

                    {/* Final do gráfico de receitas */}
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="despesas">
                <Card>
                  <CardHeader>
                    <CardTitle>Despesas</CardTitle>
                    <CardDescription>
                      Arraste as categorias para os grupos de despesas para
                      organizar e visualizar os gráficos.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                    {/* Sistema de Drag and Drop para agrupar categorias */}
                    <CategoryGroupManager
                      categorias={categoriasDespesa}
                      onGroupsChange={handleGroupsChange}
                      initialGroups={gruposDespesas}
                    />

                    {/* Seleção de ano e botão de buscar */}
                    <div className="flex items-end gap-4 p-4 bg-slate-100 rounded-lg">
                      <div className="w-48">
                        <Label className="block text-sm font-medium mb-1">
                          Ano:
                        </Label>
                        <Select onValueChange={(value) => setYear(value)}>
                          <SelectTrigger className="border rounded px-2 py-1">
                            <SelectValue placeholder="Selecione o ano" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 5 }).map((_, idx) => {
                              const yearOption = (
                                new Date().getFullYear() - idx
                              ).toString();
                              return (
                                <SelectItem key={yearOption} value={yearOption}>
                                  {yearOption}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        variant="default"
                        onClick={handleOnDespesasClick}
                        disabled={
                          selectedDespesasCategories.length === 0 ||
                          isLoadingDespesas
                        }
                      >
                        <SearchIcon className="mr-2 h-4 w-4" />
                        {isLoadingDespesas ? "Buscando..." : "Buscar Despesas"}
                      </Button>
                      {selectedDespesasCategories.length > 0 && (
                        <span className="text-sm text-muted-foreground">
                          {selectedDespesasCategories.length} categorias
                          selecionadas
                        </span>
                      )}
                    </div>

                    {/* Gráfico de Despesas por Grupos */}
                    <GruposDespesasChart
                      grupos={gruposDespesas}
                      totaisDespesas={totaisDespesas}
                      searching={searching}
                      year={year}
                    />

                    {/* Gráfico Pie Todas as Categorias para ver % de Despesas
                    {totaisDespesas.length > 0 && (
                      <PercentualCategoriasPie
                        categorias={totaisDespesas}
                        searching={searching}
                        year={year}
                        title="Distribuição de Despesas por Categoria"
                      />
                    )}
*/}

                    {/* Neste trecho precio renderizar o gráfico de despesas agrupadas
                      pegar as categorias do grupo e mostrar em barras comparando com 
                      o orçamento daquela categoria que está armazenado no estado budget.
                    */}
                    <OrcamentoVsRealizadoChart
                      grupos={gruposDespesas}
                      totaisDespesas={totaisDespesas}
                      budget={budget}
                      searching={searching}
                      year={year}
                    />

                    {/* Fim do gráfico de despesas */}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Espaço para colocar o relatório de receitas e despesas
            Chamar o gráfico com os checkboxes selecionados para fazer a busca somente das receitas das categorias selecionadas.
          */}
        </div>
      </div>
    </div>
  );
}
