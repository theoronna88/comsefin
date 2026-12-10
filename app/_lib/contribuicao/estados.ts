// Estados e regiões na ordem e nas cores da planilha
// "Contribuição de Representatividade" (preenchimento das células de cada região).

export type Regiao = "NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL";

export interface RegiaoInfo {
  id: Regiao;
  nome: string;
  cor: string;
}

export const REGIOES: readonly RegiaoInfo[] = [
  { id: "NORTE", nome: "Região Norte", cor: "#FFCC66" },
  { id: "NORDESTE", nome: "Região Nordeste", cor: "#49B4C3" },
  { id: "CENTRO_OESTE", nome: "Região Centro-Oeste", cor: "#FF874B" },
  { id: "SUDESTE", nome: "Região Sudeste", cor: "#BFBFBF" },
  { id: "SUL", nome: "Região Sul", cor: "#EC5246" },
];

export interface EstadoInfo {
  uf: string;
  nome: string;
  regiao: Regiao;
}

export const ESTADOS: readonly EstadoInfo[] = [
  { uf: "AC", nome: "Acre", regiao: "NORTE" },
  { uf: "AM", nome: "Amazonas", regiao: "NORTE" },
  { uf: "PA", nome: "Pará", regiao: "NORTE" },
  { uf: "RR", nome: "Roraima", regiao: "NORTE" },
  { uf: "RO", nome: "Rondônia", regiao: "NORTE" },
  { uf: "AP", nome: "Amapá", regiao: "NORTE" },
  { uf: "TO", nome: "Tocantins", regiao: "NORTE" },
  { uf: "BA", nome: "Bahia", regiao: "NORDESTE" },
  { uf: "MA", nome: "Maranhão", regiao: "NORDESTE" },
  { uf: "PI", nome: "Piauí", regiao: "NORDESTE" },
  { uf: "CE", nome: "Ceará", regiao: "NORDESTE" },
  { uf: "RN", nome: "Rio Grande do Norte", regiao: "NORDESTE" },
  { uf: "PB", nome: "Paraíba", regiao: "NORDESTE" },
  { uf: "PE", nome: "Pernambuco", regiao: "NORDESTE" },
  { uf: "AL", nome: "Alagoas", regiao: "NORDESTE" },
  { uf: "SE", nome: "Sergipe", regiao: "NORDESTE" },
  { uf: "MT", nome: "Mato Grosso", regiao: "CENTRO_OESTE" },
  { uf: "MS", nome: "Mato Grosso do Sul", regiao: "CENTRO_OESTE" },
  { uf: "DF", nome: "Distrito Federal", regiao: "CENTRO_OESTE" },
  { uf: "GO", nome: "Goiás", regiao: "CENTRO_OESTE" },
  { uf: "MG", nome: "Minas Gerais", regiao: "SUDESTE" },
  { uf: "SP", nome: "São Paulo", regiao: "SUDESTE" },
  { uf: "ES", nome: "Espírito Santo", regiao: "SUDESTE" },
  { uf: "RJ", nome: "Rio de Janeiro", regiao: "SUDESTE" },
  { uf: "PR", nome: "Paraná", regiao: "SUL" },
  { uf: "SC", nome: "Santa Catarina", regiao: "SUL" },
  { uf: "RS", nome: "Rio Grande do Sul", regiao: "SUL" },
];

const ESTADO_POR_UF = new Map(ESTADOS.map((e) => [e.uf, e]));
const REGIAO_POR_ID = new Map(REGIOES.map((r) => [r.id, r]));

export function getEstado(uf: string): EstadoInfo | undefined {
  return ESTADO_POR_UF.get(uf.toUpperCase());
}

export function getRegiao(id: Regiao): RegiaoInfo {
  const regiao = REGIAO_POR_ID.get(id);
  if (!regiao) throw new Error(`Região desconhecida: ${id}`);
  return regiao;
}

export function isUfValida(uf: string): boolean {
  return ESTADO_POR_UF.has(uf.toUpperCase());
}
