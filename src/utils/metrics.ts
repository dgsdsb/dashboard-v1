import { availableMonths, faturamentoData, financeiroData, folhaData, impostosData, patrimonioData } from '../data';
import type {
  DashboardFilters,
  FinanceiroRecord,
  FolhaRecord,
  FaturamentoRecord,
  ImpostoRecord,
  KpiCardData,
  Insight,
} from '../types';
import { formatMonthLabel } from './format';

type MonthKey = string; // YYYY-MM

const sumBy = <T>(items: T[], selector: (item: T) => number) => items.reduce((acc, item) => acc + selector(item), 0);

type FilterableRecord = {
  data: string;
  empresa: string;
  uf: string;
  regime: string;
  centro_custo: string;
};

const matchesFilters = (record: FilterableRecord, filters: DashboardFilters) => {
  const empresaMatch = filters.empresa === 'Todas' || record.empresa === filters.empresa;
  const ufMatch = filters.uf === 'Todas' || record.uf === filters.uf;
  const regimeMatch = filters.regime === 'Todos' || record.regime === filters.regime;
  const centroMatch = filters.centroCusto === 'Todos' || record.centro_custo === filters.centroCusto;
  return empresaMatch && ufMatch && regimeMatch && centroMatch;
};

const filterRecords = <T extends FilterableRecord>(records: T[], filters: DashboardFilters, months: MonthKey[]) => {
  const monthsSet = new Set(months);
  return records.filter((record) => monthsSet.has(record.data.slice(0, 7)) && matchesFilters(record, filters));
};

const getPreviousMonth = (month: MonthKey) => {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const previousDate = new Date(year, monthIndex - 1, 1);
  const prevMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
  return availableMonths.includes(prevMonth) ? prevMonth : null;
};

const getMonthWindow = (current: MonthKey, size: number) => {
  const currentIndex = availableMonths.indexOf(current);
  if (currentIndex === -1) return availableMonths.slice(-size);
  const start = Math.max(0, currentIndex - (size - 1));
  return availableMonths.slice(start, currentIndex + 1);
};

const getPatrimonioTotal = (month: MonthKey, filters: DashboardFilters, empresas: Set<string>) => {
  const empresasConsideradas =
    empresas.size > 0
      ? empresas
      : filters.empresa !== 'Todas'
        ? new Set([filters.empresa])
        : new Set(patrimonioData.map((item) => item.empresa));

  const monthsToUse = month === 'Todos' ? availableMonths : [month];

  return sumBy(
    patrimonioData.filter((item) => monthsToUse.includes(item.mes) && empresasConsideradas.has(item.empresa)),
    (item) => item.patrimonio_liquido,
  );
};

const groupBy = <T, K>(items: T[], keySelector: (item: T) => K) => {
  const map = new Map<K, T[]>();
  items.forEach((item) => {
    const key = keySelector(item);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  });
  return map;
};

const normalizeMonthsFilters = (filters: DashboardFilters, month: MonthKey): DashboardFilters => ({
  ...filters,
  periodo: month,
});

interface AggregatedTotals {
  receitaBruta: number;
  receitaLiquida: number;
  tributosTotal: number;
  tributosPorTipo: Record<string, number>;
  tributosRanking: Array<{ empresa: string; uf: string; valor: number }>;
  folha: {
    salarios: number;
    encargos: number;
    beneficios: number;
    total: number;
    encargosBeneficiosPercent: number;
  };
  custos: {
    fixos: number;
    variaveis: number;
    total: number;
    percentualSobreReceita: number;
  };
  financeiro: {
    entradas: number;
    saidas: number;
    outros: number;
    divida: number;
    juros: number;
    depreciacao: number;
    amortizacao: number;
    ebitda: number;
    caixaOperacional: number;
    endividamento: number;
  };
  lucroLiquido: number;
  margemLiquida: number;
  custoPessoalPercent: number;
  roe: number;
}

interface AggregatedMonthData {
  month: MonthKey;
  faturamento: FaturamentoRecord[];
  impostos: ImpostoRecord[];
  folha: FolhaRecord[];
  financeiro: FinanceiroRecord[];
  totals: AggregatedTotals;
  grouped: {
    fiscalTable: Array<{ tributo: string; empresa: string; uf: string; regime: string; centro: string; valor: number }>;
    contabilTable: Array<{ empresa: string; receitaLiquida: number; custosOperacionais: number; lucroLiquido: number; margem: number }>;
    folhaTable: Array<{ centro: string; salarios: number; encargos: number; beneficios: number; total: number }>;
    financeiroTable: Array<{ empresa: string; entradas: number; saidas: number; ebitda: number; caixa: number; endividamento: number }>;
  };
}

const buildTotals = (
  month: MonthKey,
  filters: DashboardFilters,
  faturamento: FaturamentoRecord[],
  impostos: ImpostoRecord[],
  folha: FolhaRecord[],
  financeiro: FinanceiroRecord[],
): AggregatedTotals => {
  const receitaBruta = sumBy(faturamento, (item) => item.receita_bruta);
  const receitaLiquida = sumBy(faturamento, (item) => item.receita_liquida);

  const tributosTotal = sumBy(impostos, (item) => item.valor);
  const tributosPorTipo = impostos.reduce<Record<string, number>>((acc, item) => {
    acc[item.tributo_tipo] = (acc[item.tributo_tipo] ?? 0) + item.valor;
    return acc;
  }, {});

  const tributosRankingMap = impostos.reduce<Map<string, { empresa: string; uf: string; valor: number }>>((acc, item) => {
    const chave = `${item.empresa}__${item.uf}`;
    if (!acc.has(chave)) acc.set(chave, { empresa: item.empresa, uf: item.uf, valor: 0 });
    acc.get(chave)!.valor += item.valor;
    return acc;
  }, new Map());
  const tributosRanking = Array.from(tributosRankingMap.values()).sort((a, b) => b.valor - a.valor);

  const salarios = sumBy(folha, (item) => item.salarios);
  const encargos = sumBy(folha, (item) => item.encargos_inss + item.encargos_fgts + item.decimo_terceiro + item.ferias);
  const beneficios = sumBy(folha, (item) => item.beneficios);
  const folhaTotal = salarios + encargos + beneficios;

  const encargosBeneficiosPercent = salarios === 0 ? 0 : (encargos + beneficios) / salarios;

  const outrosCustos = sumBy(financeiro, (item) => item.outros_custos);
  const entradas = sumBy(financeiro, (item) => item.entradas_op);
  const saidas = sumBy(financeiro, (item) => item.saidas_op);
  const divida = sumBy(financeiro, (item) => item.divida_total);
  const juros = sumBy(financeiro, (item) => item.juros_mensais);
  const depreciacao = sumBy(financeiro, (item) => item.depreciacao);
  const amortizacao = sumBy(financeiro, (item) => item.amortizacao);

  const ebitda = entradas - saidas + depreciacao + amortizacao;
  const caixaOperacional = entradas - saidas - juros;
  const endividamento = receitaBruta === 0 ? 0 : divida / receitaBruta;

  const custosFixos = folhaTotal;
  const custosVariaveis = outrosCustos;
  const custosOperacionais = custosFixos + custosVariaveis;
  const percentualCustosOperacionais = receitaBruta === 0 ? 0 : custosOperacionais / receitaBruta;

  const lucroLiquido = receitaLiquida - custosOperacionais - tributosTotal;
  const margemLiquida = receitaLiquida === 0 ? 0 : lucroLiquido / receitaLiquida;
  const custoPessoalPercent = receitaBruta === 0 ? 0 : folhaTotal / receitaBruta;

  const empresasConsideradas = new Set(faturamento.map((item) => item.empresa));
  const patrimonioTotal = getPatrimonioTotal(month, filters, empresasConsideradas);
  const roe = patrimonioTotal === 0 ? 0 : lucroLiquido / patrimonioTotal;

  return {
    receitaBruta,
    receitaLiquida,
    tributosTotal,
    tributosPorTipo,
    tributosRanking,
    folha: {
      salarios,
      encargos,
      beneficios,
      total: folhaTotal,
      encargosBeneficiosPercent,
    },
    custos: {
      fixos: custosFixos,
      variaveis: custosVariaveis,
      total: custosOperacionais,
      percentualSobreReceita: percentualCustosOperacionais,
    },
    financeiro: {
      entradas,
      saidas,
      outros: outrosCustos,
      divida,
      juros,
      depreciacao,
      amortizacao,
      ebitda,
      caixaOperacional,
      endividamento,
    },
    lucroLiquido,
    margemLiquida,
    custoPessoalPercent,
    roe,
  };
};

const buildGroupedData = (
  faturamento: FaturamentoRecord[],
  impostos: ImpostoRecord[],
  folha: FolhaRecord[],
  financeiro: FinanceiroRecord[],
) => {
  const fiscalGroup = impostos.reduce<
    Map<string, { tributo: string; empresa: string; uf: string; regime: string; centro: string; valor: number }>
  >((acc, item) => {
    const chave = `${item.tributo_tipo}|${item.empresa}|${item.uf}|${item.regime}|${item.centro_custo}`;
    if (!acc.has(chave)) {
      acc.set(chave, { tributo: item.tributo_tipo, empresa: item.empresa, uf: item.uf, regime: item.regime, centro: item.centro_custo, valor: 0 });
    }
    acc.get(chave)!.valor += item.valor;
    return acc;
  }, new Map());

  const contabilGroup = groupBy(faturamento, (item) => item.empresa);
  const contabilTable = Array.from(contabilGroup.entries()).map(([empresa, registros]) => {
    const receitaLiquida = sumBy(registros, (item) => item.receita_liquida);
    const impostosEmpresa = sumBy(impostos.filter((imp) => imp.empresa === empresa), (imp) => imp.valor);
    const folhaEmpresa = folha.filter((fol) => fol.empresa === empresa);
    const folhaTotal = sumBy(
      folhaEmpresa,
      (fol) => fol.salarios + fol.encargos_inss + fol.encargos_fgts + fol.decimo_terceiro + fol.ferias + fol.beneficios,
    );
    const outrosCustos = sumBy(financeiro.filter((fin) => fin.empresa === empresa), (fin) => fin.outros_custos);
    const custosOperacionais = folhaTotal + outrosCustos;
    const lucroLiquido = receitaLiquida - custosOperacionais - impostosEmpresa;
    const margem = receitaLiquida === 0 ? 0 : lucroLiquido / receitaLiquida;

    return { empresa, receitaLiquida, custosOperacionais, lucroLiquido, margem };
  });

  const folhaGroup = groupBy(folha, (item) => item.centro_custo);
  const folhaTable = Array.from(folhaGroup.entries()).map(([centro, registros]) => {
    const salarios = sumBy(registros, (item) => item.salarios);
    const encargos = sumBy(registros, (item) => item.encargos_inss + item.encargos_fgts + item.decimo_terceiro + item.ferias);
    const beneficios = sumBy(registros, (item) => item.beneficios);
    const total = salarios + encargos + beneficios;
    return { centro, salarios, encargos, beneficios, total };
  });

  const financeiroGroup = groupBy(financeiro, (item) => item.empresa);
  const faturamentoPorEmpresa = groupBy(faturamento, (item) => item.empresa);
  const financeiroTable = Array.from(financeiroGroup.entries()).map(([empresa, registros]) => {
    const entradas = sumBy(registros, (item) => item.entradas_op);
    const saidas = sumBy(registros, (item) => item.saidas_op);
    const juros = sumBy(registros, (item) => item.juros_mensais);
    const depreciacao = sumBy(registros, (item) => item.depreciacao);
    const amortizacao = sumBy(registros, (item) => item.amortizacao);
    const ebitda = entradas - saidas + depreciacao + amortizacao;
    const caixa = entradas - saidas - juros;
    const divida = sumBy(registros, (item) => item.divida_total);
    const receitaBrutaEmpresa = sumBy(faturamentoPorEmpresa.get(empresa) ?? [], (item) => item.receita_bruta);
    const endividamento = receitaBrutaEmpresa === 0 ? 0 : divida / receitaBrutaEmpresa;

    return { empresa, entradas, saidas, ebitda, caixa, endividamento };
  });

  return {
    fiscalTable: Array.from(fiscalGroup.values()).sort((a, b) => b.valor - a.valor),
    contabilTable: contabilTable.sort((a, b) => b.receitaLiquida - a.receitaLiquida),
    folhaTable: folhaTable.sort((a, b) => b.total - a.total),
    financeiroTable: financeiroTable.sort((a, b) => b.ebitda - a.ebitda),
  };
};

const aggregateMonth = (month: MonthKey, filters: DashboardFilters): AggregatedMonthData => {
  const normalizedFilters = normalizeMonthsFilters(filters, month);
  const faturamento = filterRecords(faturamentoData, normalizedFilters, [month]);
  const impostos = filterRecords(impostosData, normalizedFilters, [month]);
  const folha = filterRecords(folhaData, normalizedFilters, [month]);
  const financeiro = filterRecords(financeiroData, normalizedFilters, [month]);

  const totals = buildTotals(month, normalizedFilters, faturamento, impostos, folha, financeiro);
  const grouped = buildGroupedData(faturamento, impostos, folha, financeiro);

  return { month, faturamento, impostos, folha, financeiro, totals, grouped };
};

const aggregateRange = (months: MonthKey[], filters: DashboardFilters, label: MonthKey): AggregatedMonthData => {
  if (months.length === 1) {
    return aggregateMonth(months[0], filters);
  }

  const normalizedFilters = { ...filters, periodo: label };
  const faturamento = filterRecords(faturamentoData, normalizedFilters, months);
  const impostos = filterRecords(impostosData, normalizedFilters, months);
  const folha = filterRecords(folhaData, normalizedFilters, months);
  const financeiro = filterRecords(financeiroData, normalizedFilters, months);

  const totals = buildTotals(label, normalizedFilters, faturamento, impostos, folha, financeiro);
  const grouped = buildGroupedData(faturamento, impostos, folha, financeiro);

  const monthLabel = months[months.length - 1] ?? label;

  return { month: monthLabel, faturamento, impostos, folha, financeiro, totals, grouped };
};

const buildKpis = (current: AggregatedMonthData, previous: AggregatedMonthData | null): KpiCardData[] => {
  const prevTotals = previous?.totals;

  const tributoRankingAtual = current.totals.tributosRanking[0];
  const rankingAnteriorMap = previous
    ? new Map(previous.totals.tributosRanking.map((item) => [`${item.empresa}__${item.uf}`, item.valor]))
    : new Map<string, number>();
  const rankingAnteriorValor =
    tributoRankingAtual && rankingAnteriorMap.size > 0
      ? rankingAnteriorMap.get(`${tributoRankingAtual.empresa}__${tributoRankingAtual.uf}`) ?? 0
      : 0;

  return [
    {
      id: 'fiscal-total-tributos',
      area: 'Fiscal',
      label: 'Tributos pagos',
      valor: current.totals.tributosTotal,
      formatter: 'currency',
      variacao: { valor: current.totals.tributosTotal - (prevTotals?.tributosTotal ?? 0), formatter: 'currency' },
    },
    {
      id: 'fiscal-carga',
      area: 'Fiscal',
      label: 'Carga tributária efetiva',
      valor: current.totals.receitaBruta === 0 ? 0 : current.totals.tributosTotal / current.totals.receitaBruta,
      formatter: 'percent',
      variacao: {
        valor:
          (current.totals.receitaBruta === 0 ? 0 : current.totals.tributosTotal / current.totals.receitaBruta) -
          (prevTotals?.receitaBruta ? prevTotals.tributosTotal / prevTotals.receitaBruta : 0),
        formatter: 'pp',
      },
    },
    {
      id: 'fiscal-ranking',
      area: 'Fiscal',
      label: tributoRankingAtual
        ? `Maior contribuinte • ${tributoRankingAtual.empresa} • ${tributoRankingAtual.uf}`
        : 'Maior contribuinte',
      valor: tributoRankingAtual ? tributoRankingAtual.valor : 0,
      formatter: 'currency',
      variacao: { valor: (tributoRankingAtual ? tributoRankingAtual.valor : 0) - rankingAnteriorValor, formatter: 'currency' },
    },
    {
      id: 'contabil-lucro',
      area: 'Contábil',
      label: 'Lucro líquido',
      valor: current.totals.lucroLiquido,
      formatter: 'currency',
      variacao: { valor: current.totals.lucroLiquido - (prevTotals?.lucroLiquido ?? 0), formatter: 'currency' },
      secondary: {
        label: 'Margem líquida',
        valor: current.totals.margemLiquida,
        variacao: current.totals.margemLiquida - (prevTotals?.margemLiquida ?? 0),
        formatter: 'percent',
      },
    },
    {
      id: 'contabil-custo-operacional',
      area: 'Contábil',
      label: 'Custo operacional / Receita',
      valor: current.totals.custos.percentualSobreReceita,
      formatter: 'percent',
      variacao: {
        valor: current.totals.custos.percentualSobreReceita - (prevTotals?.custos.percentualSobreReceita ?? 0),
        formatter: 'pp',
      },
    },
    {
      id: 'contabil-roe',
      area: 'Contábil',
      label: 'ROE',
      valor: current.totals.roe,
      formatter: 'percent',
      variacao: { valor: current.totals.roe - (prevTotals?.roe ?? 0), formatter: 'pp' },
    },
    {
      id: 'folha-custo-total',
      area: 'Folha',
      label: 'Custo total de pessoal',
      valor: current.totals.folha.total,
      formatter: 'currency',
      variacao: { valor: current.totals.folha.total - (prevTotals?.folha.total ?? 0), formatter: 'currency' },
    },
    {
      id: 'folha-custo-receita',
      area: 'Folha',
      label: 'Pessoal / Faturamento',
      valor: current.totals.custoPessoalPercent,
      formatter: 'percent',
      variacao: { valor: current.totals.custoPessoalPercent - (prevTotals?.custoPessoalPercent ?? 0), formatter: 'pp' },
    },
    {
      id: 'folha-encargos-beneficios',
      area: 'Folha',
      label: 'Encargos + benefícios / salários',
      valor: current.totals.folha.encargosBeneficiosPercent,
      formatter: 'percent',
      variacao: {
        valor: current.totals.folha.encargosBeneficiosPercent - (prevTotals?.folha.encargosBeneficiosPercent ?? 0),
        formatter: 'pp',
      },
    },
    {
      id: 'financeiro-ebitda',
      area: 'Financeiro',
      label: 'EBITDA',
      valor: current.totals.financeiro.ebitda,
      formatter: 'currency',
      variacao: { valor: current.totals.financeiro.ebitda - (prevTotals?.financeiro.ebitda ?? 0), formatter: 'currency' },
    },
    {
      id: 'financeiro-caixa',
      area: 'Financeiro',
      label: 'Geração de caixa operacional',
      valor: current.totals.financeiro.caixaOperacional,
      formatter: 'currency',
      variacao: {
        valor: current.totals.financeiro.caixaOperacional - (prevTotals?.financeiro.caixaOperacional ?? 0),
        formatter: 'currency',
      },
    },
    {
      id: 'financeiro-endividamento',
      area: 'Financeiro',
      label: 'Endividamento',
      valor: current.totals.financeiro.endividamento,
      formatter: 'percent',
      variacao: { valor: current.totals.financeiro.endividamento - (prevTotals?.financeiro.endividamento ?? 0), formatter: 'pp' },
    },
  ];
};

const buildInsight = (
  current: AggregatedMonthData,
  previous: AggregatedMonthData | null,
  area: 'Fiscal' | 'Contábil' | 'Folha' | 'Financeiro',
): Insight => {
  const previousLabel = previous ? formatMonthLabel(previous.month) : '';

  if (area === 'Fiscal') {
    const cargaAtual = current.totals.receitaBruta === 0 ? 0 : current.totals.tributosTotal / current.totals.receitaBruta;
    const cargaAnterior = previous && previous.totals.receitaBruta !== 0 ? previous.totals.tributosTotal / previous.totals.receitaBruta : 0;
    const delta = cargaAtual - cargaAnterior;

    const tributosComparacao = new Map<string, number>();
    previous?.impostos.forEach((item) => {
      const chave = item.tributo_tipo;
      tributosComparacao.set(chave, (tributosComparacao.get(chave) ?? 0) - item.valor);
    });
    current.impostos.forEach((item) => {
      const chave = item.tributo_tipo;
      tributosComparacao.set(chave, (tributosComparacao.get(chave) ?? 0) + item.valor);
    });

    const impactoMaior = Array.from(tributosComparacao.entries()).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    const driver = impactoMaior ? impactoMaior[0] : 'tributos';

    return {
      title: delta >= 0 ? 'Carga tributária em alta' : 'Tributo reduzido no período',
      detail:
        previous && delta !== 0
          ? `Carga tributária ${delta >= 0 ? 'subiu' : 'caiu'} ${Math.abs(delta * 100).toFixed(1)} p.p. vs ${previousLabel}, puxada por ${driver}.`
          : 'Carga tributária estável no comparativo com o mês anterior.',
    };
  }

  if (area === 'Contábil') {
    const deltaLucro = current.totals.lucroLiquido - (previous?.totals.lucroLiquido ?? 0);
    const deltaMargem = current.totals.margemLiquida - (previous?.totals.margemLiquida ?? 0);
    const custoDelta = current.totals.custos.percentualSobreReceita - (previous?.totals.custos.percentualSobreReceita ?? 0);

    return {
      title: deltaLucro >= 0 ? 'Lucro líquido em evolução' : 'Pressão sobre margem',
      detail:
        previous && (deltaLucro !== 0 || deltaMargem !== 0)
          ? `Lucro líquido ${deltaLucro >= 0 ? 'aumentou' : 'reduziu'} ${Math.abs(deltaLucro).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} vs ${previousLabel}, com variação de ${deltaMargem >= 0 ? '+' : ''}${(deltaMargem * 100).toFixed(1)} p.p. na margem. Custo operacional mudou ${custoDelta >= 0 ? '+' : ''}${(custoDelta * 100).toFixed(1)} p.p. no período.`
          : 'Margem e lucro estáveis frente ao mês anterior.',
    };
  }

  if (area === 'Folha') {
    const deltaFolha = current.totals.folha.total - (previous?.totals.folha.total ?? 0);
    const centroDestaque = current.grouped.folhaTable.sort((a, b) => b.total - a.total)[0];
    const centroAnteriorMap = new Map(previous?.grouped.folhaTable.map((item) => [item.centro, item.total]));
    const centroDelta = centroDestaque ? centroDestaque.total - (centroAnteriorMap.get(centroDestaque.centro) ?? 0) : 0;

    return {
      title: deltaFolha >= 0 ? 'Folha pressionando custos' : 'Folha em retração',
      detail:
        previous && deltaFolha !== 0
          ? `Custo de pessoal ${deltaFolha >= 0 ? 'subiu' : 'caiu'} ${Math.abs(deltaFolha).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} vs ${previousLabel}, com destaque para ${centroDestaque?.centro ?? 'os centros'} (${centroDelta >= 0 ? '+' : ''}${centroDelta.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}).`
          : 'Folha permanece em linha com o mês anterior.',
    };
  }

  // Financeiro
  const deltaEbitda = current.totals.financeiro.ebitda - (previous?.totals.financeiro.ebitda ?? 0);
  const deltaEndividamento = current.totals.financeiro.endividamento - (previous?.totals.financeiro.endividamento ?? 0);

  return {
    title: deltaEbitda >= 0 ? 'EBITDA resiliente' : 'EBITDA em queda',
    detail:
      previous && (deltaEbitda !== 0 || deltaEndividamento !== 0)
        ? `EBITDA ${deltaEbitda >= 0 ? 'cresceu' : 'recuou'} ${Math.abs(deltaEbitda).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} e endividamento ${deltaEndividamento >= 0 ? 'avançou' : 'cedeu'} ${Math.abs(deltaEndividamento * 100).toFixed(1)} p.p. vs ${previousLabel}.`
        : 'EBITDA e endividamento estáveis em relação ao mês anterior.',
  };
};

export interface DashboardComputation {
  current: AggregatedMonthData;
  previous: AggregatedMonthData | null;
  trends: {
    fiscal: Array<{ mes: string; label: string; tributos: number; receita: number; carga: number }>;
    contabil: Array<{ mes: string; label: string; lucro: number; margem: number; receitaLiquida: number }>;
    folha: Array<{ mes: string; label: string; custo: number; percentual: number }>;
    financeiro: Array<{ mes: string; label: string; ebitda: number; caixa: number; endividamento: number }>;
  };
  kpis: KpiCardData[];
  insights: {
    fiscal: Insight;
    contabil: Insight;
    folha: Insight;
    financeiro: Insight;
  };
}

export const buildDashboard = (filters: DashboardFilters): DashboardComputation => {
  const isAllPeriods = filters.periodo === 'Todos';
  const baseMonth = filters.periodo;

  const current = isAllPeriods
    ? aggregateRange(availableMonths, filters, 'Todos')
    : aggregateMonth(filters.periodo, filters);
  const previous = (() => {
    if (isAllPeriods) {
      if (availableMonths.length <= 1) return null;
      const previousMonths = availableMonths.slice(0, -1);
      const previousLabel = previousMonths[previousMonths.length - 1];
      return aggregateRange(previousMonths, filters, previousLabel);
    }
    const prevMonth = getPreviousMonth(baseMonth);
    return prevMonth ? aggregateMonth(prevMonth, filters) : null;
  })();

  const monthWindow = baseMonth ? getMonthWindow(baseMonth, 6) : availableMonths.slice(-6);
  const fiscalTrend = monthWindow.map((mes) => {
    const aggregated = aggregateMonth(mes, filters);
    const carga = aggregated.totals.receitaBruta === 0 ? 0 : aggregated.totals.tributosTotal / aggregated.totals.receitaBruta;
    return { mes, label: formatMonthLabel(mes), tributos: aggregated.totals.tributosTotal, receita: aggregated.totals.receitaBruta, carga };
  });

  const contabilTrend = monthWindow.map((mes) => {
    const aggregated = aggregateMonth(mes, filters);
    return { mes, label: formatMonthLabel(mes), lucro: aggregated.totals.lucroLiquido, margem: aggregated.totals.margemLiquida, receitaLiquida: aggregated.totals.receitaLiquida };
  });

  const folhaTrend = monthWindow.map((mes) => {
    const aggregated = aggregateMonth(mes, filters);
    return { mes, label: formatMonthLabel(mes), custo: aggregated.totals.folha.total, percentual: aggregated.totals.custoPessoalPercent };
  });

  const financeiroTrend = monthWindow.map((mes) => {
    const aggregated = aggregateMonth(mes, filters);
    return { mes, label: formatMonthLabel(mes), ebitda: aggregated.totals.financeiro.ebitda, caixa: aggregated.totals.financeiro.caixaOperacional, endividamento: aggregated.totals.financeiro.endividamento };
  });

  const kpis = buildKpis(current, previous);

  const insights = {
    fiscal: buildInsight(current, previous, 'Fiscal'),
    contabil: buildInsight(current, previous, 'Contábil'),
    folha: buildInsight(current, previous, 'Folha'),
    financeiro: buildInsight(current, previous, 'Financeiro'),
  };

  return { current, previous, trends: { fiscal: fiscalTrend, contabil: contabilTrend, folha: folhaTrend, financeiro: financeiroTrend }, kpis, insights };
};
