import faturamentoRaw from './faturamento.json';
import impostosRaw from './impostos.json';
import folhaRaw from './folha.json';
import financeiroRaw from './financeiro.json';
import patrimonioRaw from './patrimonio.json';
import type {
  FaturamentoRecord,
  ImpostoRecord,
  FolhaRecord,
  FinanceiroRecord,
  PatrimonioRecord,
  MesSerie,
  TributoTipo,
  Contribuinte,
  CentroCusto,
} from '../types';

// Remapeia meses para 2025-07, 2025-08 e 2025-09 usando os 3 últimos meses disponíveis do dataset
const baseFaturamento = faturamentoRaw as FaturamentoRecord[];
const baseImpostos = impostosRaw as ImpostoRecord[];
const baseFolha = folhaRaw as FolhaRecord[];
const baseFinanceiro = financeiroRaw as FinanceiroRecord[];
const basePatrimonio = patrimonioRaw as PatrimonioRecord[];

const existingMonths = Array.from(new Set(baseFaturamento.map((i) => i.data.slice(0, 7)))).sort();
const srcWindow = existingMonths.slice(-3); // usa os 3 últimos meses do dataset
const targetMonths = ['2025-07', '2025-08', '2025-09'];
const monthMap = new Map<string, string>(srcWindow.map((src, idx) => [src, targetMonths[idx] ?? src]));

function remapMonth(dateIso: string): string {
  const ym = dateIso.slice(0, 7);
  const mapped = monthMap.get(ym);
  if (!mapped) return dateIso; // fora da janela: será filtrado adiante
  // preserva dia se existir
  const day = dateIso.length >= 10 ? dateIso.slice(8, 10) : '01';
  return `${mapped}-${day}`;
}

export const faturamentoData = baseFaturamento
  .filter((i) => monthMap.has(i.data.slice(0, 7)))
  .map((i) => ({ ...i, data: remapMonth(i.data) }));

export const impostosData = baseImpostos
  .filter((i) => monthMap.has(i.data.slice(0, 7)))
  .map((i) => ({ ...i, data: remapMonth(i.data) }));

export const folhaData = baseFolha
  .filter((i) => monthMap.has(i.data.slice(0, 7)))
  .map((i) => ({ ...i, data: remapMonth(i.data) }));

export const financeiroData = baseFinanceiro
  .filter((i) => monthMap.has(i.data.slice(0, 7)))
  .map((i) => ({ ...i, data: remapMonth(i.data) }));

export const patrimonioData = basePatrimonio
  .filter((i) => monthMap.has(i.mes))
  .map((i) => ({ ...i, mes: monthMap.get(i.mes)! }));

export const availableMonths = targetMonths;

export const filterOptions = {
  empresas: Array.from(new Set(faturamentoData.map((item) => item.empresa))).sort(),
  ufs: Array.from(new Set(faturamentoData.map((item) => item.uf))).sort(),
  regimes: Array.from(new Set(faturamentoData.map((item) => item.regime))).sort(),
  centros: Array.from(new Set(faturamentoData.map((item) => item.centro_custo))).sort(),
};

const monthKey = (iso: string) => iso.slice(0, 7);

const monthlyReceita = new Map<string, number>();
faturamentoData.forEach((item) => {
  const key = monthKey(item.data);
  monthlyReceita.set(key, (monthlyReceita.get(key) ?? 0) + item.receita_liquida);
});

const monthlyLucro = new Map<string, number>();
financeiroData.forEach((item) => {
  const key = monthKey(item.data);
  const custos =
    item.saidas_op + item.outros_custos + item.juros_mensais + item.depreciacao + item.amortizacao;
  const lucro = item.entradas_op - custos;
  monthlyLucro.set(key, (monthlyLucro.get(key) ?? 0) + lucro);
});

// Ajuste os campos conforme seu schema real (ex.: trocar entradas/lucro)
export const serieMensal: MesSerie[] = targetMonths.map((mes) => {
  const receita = monthlyReceita.get(mes) ?? 0;
  const lucro = monthlyLucro.get(mes) ?? 0;
  const margem = receita > 0 ? lucro / receita : 0;
  return {
    mes,
    receita,
    lucro,
    margem: Number.isFinite(margem) ? margem : 0,
  };
});

const tributosPorTipoMap = new Map<string, number>();
impostosData.forEach((item) => {
  tributosPorTipoMap.set(item.tributo_tipo, (tributosPorTipoMap.get(item.tributo_tipo) ?? 0) + item.valor);
});

// Ajuste se existir agregador pronto no JSON
export const tributosPorTipo: TributoTipo[] = Array.from(tributosPorTipoMap.entries())
  .map(([tipo, valor]) => ({ tipo, valor }))
  .sort((a, b) => b.valor - a.valor);

const contribuintesMap = new Map<string, number>();
financeiroData.forEach((item) => {
  // Ajuste a chave caso o JSON tenha um campo especifico (ex.: unidade, contribuinte_id)
  contribuintesMap.set(item.empresa, (contribuintesMap.get(item.empresa) ?? 0) + item.entradas_op);
});

export const topContribuintes: Contribuinte[] = Array.from(contribuintesMap.entries())
  .map(([nome, valor]) => ({ nome, valor }))
  .sort((a, b) => b.valor - a.valor);

const centrosCustoMap = new Map<string, { receita: number; custo: number }>();
faturamentoData.forEach((item) => {
  const bucket = centrosCustoMap.get(item.centro_custo) ?? { receita: 0, custo: 0 };
  bucket.receita += item.receita_liquida;
  centrosCustoMap.set(item.centro_custo, bucket);
});

financeiroData.forEach((item) => {
  const bucket = centrosCustoMap.get(item.centro_custo) ?? { receita: 0, custo: 0 };
  const custo =
    item.saidas_op + item.outros_custos + item.juros_mensais + item.depreciacao + item.amortizacao;
  bucket.custo += custo;
  centrosCustoMap.set(item.centro_custo, bucket);
});

// Ajuste os campos conforme o schema real dos centros
export const centrosCusto: CentroCusto[] = Array.from(centrosCustoMap.entries()).map(([centro, valores]) => ({
  centro,
  receita: valores.receita,
  custo: valores.custo,
}));
