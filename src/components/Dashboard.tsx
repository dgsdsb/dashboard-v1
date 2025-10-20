import { Fragment, useCallback, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  DollarSign,
  FileText,
  Filter,
  PieChart,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  ReceitaLucroLinha,
  MargemArea,
  TributosBar,
  ContribuintesPie,
  CustoReceitaBars,
  Sparkline,
  FiscalReceitaTributosChart,
  FiscalCargaTrendChart,
  FiscalTributosDistribuicaoChart,
  ContabilReceitaLucroChart,
  ContabilMargemTrendChart,
  ContabilDistribuicaoChart,
  FolhaCustoTrendChart,
  FolhaCentroDistribuicaoChart,
  FinanceiroFluxoBarChart,
  FinanceiroEndividamentoChart,
} from "./Charts";
import {
  availableMonths,
  filterOptions,
  faturamentoData,
  impostosData,
  financeiroData,
} from "../data";
import type { DashboardFilters, ValueFormatter } from "../types";
import { buildDashboard } from "../utils/metrics";
import {
  formatCurrency,
  formatMonthLabel,
  formatPercent,
  formatPercentPoints,
  formatSignedCurrency,
  formatSignedNumber,
} from "../utils/format";
type Trend = "up" | "down" | "neutral";
type FilterKey = "empresa" | "uf" | "regime" | "centroCusto";
const highlightCardStyles: Record<string, { gradient: string; glow: string; icon: LucideIcon }> = {
  receita: { gradient: "from-cyan-500 via-blue-500 to-indigo-600", glow: "shadow-cyan-500/50", icon: DollarSign },
  lucro: { gradient: "from-emerald-500 via-green-500 to-teal-600", glow: "shadow-emerald-500/50", icon: TrendingUp },
  margem: { gradient: "from-purple-500 via-fuchsia-500 to-pink-600", glow: "shadow-purple-500/50", icon: Target },
  ebitda: { gradient: "from-orange-500 via-amber-500 to-yellow-600", glow: "shadow-orange-500/50", icon: BarChart3 },
};
const fallbackHighlightStyle = {
  gradient: "from-slate-700 to-slate-800",
  glow: "shadow-slate-700/40",
  icon: Zap,
};
const areaStyles: Record<string, { gradient: string; icon: LucideIcon }> = {
  fiscal: { gradient: "from-blue-600 to-cyan-600", icon: FileText },
  contabil: { gradient: "from-teal-600 to-cyan-600", icon: PieChart },
  folha: { gradient: "from-purple-600 to-fuchsia-600", icon: Users },
  financeiro: { gradient: "from-orange-600 to-amber-600", icon: Activity },
};
const areaIdMap: Record<string, string> = {
  fiscal: "fiscal",
  contabil: "contabil",
  folha: "folha",
  financeiro: "financeiro",
};
const tabs = [
  { id: "geral", label: "Visão Geral", icon: BarChart3 },
  { id: "fiscal", label: "Fiscal", icon: FileText },
  { id: "contabil", label: "Contabil", icon: PieChart },
  { id: "folha", label: "Folha de Pagamento", icon: Users },
  { id: "financeiro", label: "Financeiro", icon: DollarSign },
] as const;
type TabId = (typeof tabs)[number]["id"];
type DashboardTrends = ReturnType<typeof buildDashboard>["trends"];
const HIGHLIGHT_CARD_CATEGORY: Partial<Record<string, TabId>> = {
  receita: "contabil",
  lucro: "contabil",
  margem: "contabil",
  ebitda: "financeiro",
};
const CARD_CATEGORY: Record<string, TabId> = {
  "fiscal-total-tributos": "fiscal",
  "fiscal-carga": "fiscal",
  "fiscal-ranking": "fiscal",
  "contabil-lucro": "contabil",
  "contabil-custo-operacional": "contabil",
  "contabil-roe": "contabil",
  "folha-custo-total": "folha",
  "folha-custo-receita": "folha",
  "folha-encargos-beneficios": "folha",
  "financeiro-ebitda": "financeiro",
  "financeiro-caixa": "financeiro",
  "financeiro-endividamento": "financeiro",
};
const CARD_SPARKLINE_CONFIG: Partial<
  Record<string, { trend: keyof DashboardTrends; dataKey: string; color: string }>
> = {
  "fiscal-total-tributos": { trend: "fiscal", dataKey: "tributos", color: "#f472b6" },
  "fiscal-carga": { trend: "fiscal", dataKey: "carga", color: "#38bdf8" },
  "contabil-lucro": { trend: "contabil", dataKey: "lucro", color: "#22d3ee" },
  "contabil-custo-operacional": { trend: "contabil", dataKey: "margem", color: "#f97316" },
  "folha-custo-total": { trend: "folha", dataKey: "custo", color: "#c084fc" },
  "folha-custo-receita": { trend: "folha", dataKey: "percentual", color: "#22d3ee" },
  "folha-encargos-beneficios": { trend: "folha", dataKey: "percentual", color: "#38bdf8" },
  "financeiro-ebitda": { trend: "financeiro", dataKey: "ebitda", color: "#22d3ee" },
  "financeiro-caixa": { trend: "financeiro", dataKey: "caixa", color: "#34d399" },
  "financeiro-endividamento": { trend: "financeiro", dataKey: "endividamento", color: "#f97316" },
};
const AREA_PLACEHOLDER: Record<Exclude<TabId, "geral">, string> = {
  fiscal: "Graficos fiscais especificos podem ser integrados aqui.",
  contabil: "Graficos contabeis especificos podem ser integrados aqui.",
  folha: "Graficos da folha podem ser integrados aqui.",
  financeiro: "Graficos financeiros especificos podem ser integrados aqui.",
};
const filterOptionLists = {
  empresa: ["Todas", ...filterOptions.empresas] as Array<DashboardFilters["empresa"]>,
  uf: ["Todas", ...filterOptions.ufs] as Array<DashboardFilters["uf"]>,
  regime: ["Todos", ...filterOptions.regimes] as Array<DashboardFilters["regime"]>,
  centroCusto: ["Todos", ...filterOptions.centros] as Array<DashboardFilters["centroCusto"]>,
} as const;
const normalizeAreaKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]/gi, "")
    .toLowerCase() || value.toLowerCase();
const formatDisplayValue = (value: number | string, formatter: ValueFormatter): string => {
  if (typeof value === "string") return value;
  switch (formatter) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return formatPercent(value);
    case "pp":
      return formatPercentPoints(value * 100);
    default:
      return value.toString();
  }
};
const formatSignedPercent = (value: number): string => {
  if (!Number.isFinite(value)) return "-";
  if (value === 0) return formatPercent(0);
  const sign = value > 0 ? "+" : "-";
  const formatted = formatPercent(Math.abs(value));
  return `${sign}${formatted}`;
};
const formatChangeValue = (value: number | null | undefined, formatter: ValueFormatter): string => {
  if (!Number.isFinite(value ?? NaN)) return "-";
  const numeric = value as number;
  switch (formatter) {
    case "currency":
      return formatSignedCurrency(numeric);
    case "percent":
      return formatSignedPercent(numeric);
    case "pp":
      return formatPercentPoints(numeric * 100);
    default:
      return formatSignedNumber(numeric);
  }
};
const formatHighlightChange = (value: number | null, formatter: ValueFormatter): string => {
  if (value === null || value === undefined) return "Sem historico";
  return formatChangeValue(value, formatter);
};
const getTrend = (value: number | null | undefined): Trend => {
  if (!Number.isFinite(value ?? NaN)) return "neutral";
  if ((value as number) > 0) return "up";
  if ((value as number) < 0) return "down";
  return "neutral";
};
const formatPeriodOption = (value: string) => (value === "Todos" ? "Todos" : formatMonthLabel(value));
const Dashboard = () => {
  const periodOptions = useMemo(() => ["Todos", ...[...availableMonths].reverse()], [availableMonths]);
  const initialPeriod = "Todos";
  const [filters, setFilters] = useState<DashboardFilters>({
    periodo: initialPeriod,
    empresa: "Todas",
    uf: "Todas",
    regime: "Todos",
    centroCusto: "Todos",
  });
  const [activeTab, setActiveTab] = useState<TabId>("geral");
  const [isFiltersOpen, setFiltersOpen] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const monthsFilter = useMemo(
    () => (filters.periodo === "Todos" ? [...availableMonths] : [filters.periodo]),
    [filters.periodo],
  );
  const monthSet = useMemo(() => new Set(monthsFilter), [monthsFilter]);
  const matchesFilter = useCallback(
    (record: { empresa: string; uf: string; regime: string; centro_custo: string }) => {
      if (filters.empresa !== "Todas" && record.empresa !== filters.empresa) return false;
      if (filters.uf !== "Todas" && record.uf !== filters.uf) return false;
      if (filters.regime !== "Todos" && record.regime !== filters.regime) return false;
      if (filters.centroCusto !== "Todos" && record.centro_custo !== filters.centroCusto) return false;
      return true;
    },
    [filters.empresa, filters.uf, filters.regime, filters.centroCusto],
  );
  const filteredFaturamento = useMemo(
    () => faturamentoData.filter((item) => monthSet.has(item.data.slice(0, 7)) && matchesFilter(item)),
    [monthSet, matchesFilter],
  );
  const filteredImpostos = useMemo(
    () => impostosData.filter((item) => monthSet.has(item.data.slice(0, 7)) && matchesFilter(item)),
    [monthSet, matchesFilter],
  );
  const filteredFinanceiro = useMemo(
    () => financeiroData.filter((item) => monthSet.has(item.data.slice(0, 7)) && matchesFilter(item)),
    [monthSet, matchesFilter],
  );
  const dashboard = useMemo(() => buildDashboard(filters), [filters]);
  const { current, previous, kpis, trends } = dashboard;
  const geralReceitaSerie = useMemo(() => {
    const months = monthsFilter.length > 0 ? monthsFilter : [...availableMonths];
    return months.map((mes) => {
      const receita = filteredFaturamento
        .filter((item) => item.data.slice(0, 7) === mes)
        .reduce((acc, item) => acc + item.receita_liquida, 0);
      const financeiroMes = filteredFinanceiro.filter((item) => item.data.slice(0, 7) === mes);
      const entradas = financeiroMes.reduce((acc, item) => acc + item.entradas_op, 0);
      const custos = financeiroMes.reduce(
        (acc, item) =>
          acc + item.saidas_op + item.outros_custos + item.juros_mensais + item.depreciacao + item.amortizacao,
        0,
      );
      const lucro = entradas - custos;
      const margem = receita > 0 ? lucro / receita : 0;
      return { mes, receita, lucro, margem };
    });
  }, [monthsFilter, filteredFaturamento, filteredFinanceiro]);
  const geralTributosPorTipo = useMemo(() => {
    const map = new Map<string, number>();
    filteredImpostos.forEach((item) => {
      map.set(item.tributo_tipo, (map.get(item.tributo_tipo) ?? 0) + item.valor);
    });
    return Array.from(map.entries())
      .map(([tipo, valor]) => ({ tipo, valor }))
      .sort((a, b) => b.valor - a.valor);
  }, [filteredImpostos]);
  const geralContribuintes = useMemo(() => {
    const map = new Map<string, number>();
    filteredFinanceiro.forEach((item) => {
      map.set(item.empresa, (map.get(item.empresa) ?? 0) + item.entradas_op);
    });
    return Array.from(map.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 8);
  }, [filteredFinanceiro]);
  const geralCentros = useMemo(() => {
    const map = new Map<string, { receita: number; custo: number }>();
    filteredFaturamento.forEach((item) => {
      const bucket = map.get(item.centro_custo) ?? { receita: 0, custo: 0 };
      bucket.receita += item.receita_liquida;
      map.set(item.centro_custo, bucket);
    });
    filteredFinanceiro.forEach((item) => {
      const bucket = map.get(item.centro_custo) ?? { receita: 0, custo: 0 };
      const custo =
        item.saidas_op + item.outros_custos + item.juros_mensais + item.depreciacao + item.amortizacao;
      bucket.custo += custo;
      map.set(item.centro_custo, bucket);
    });
    return Array.from(map.entries()).map(([centro, valores]) => ({
      centro,
      receita: valores.receita,
      custo: valores.custo,
    }));
  }, [filteredFaturamento, filteredFinanceiro]);
  const fiscalCharts = useMemo(() => {
    const receitaTributos = trends.fiscal.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      receita: Number(item.receita ?? 0),
      tributos: Number(item.tributos ?? 0),
    }));
    const cargaSerie = trends.fiscal.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      carga: Number(item.carga ?? 0),
    }));
    const ufTotals = new Map<string, number>();
    (current.grouped.fiscalTable as Array<Record<string, unknown>>).forEach((row) => {
      const entry = row as { uf?: string; valor?: number };
      const uf = entry.uf ?? "Nao informado";
      const valor = Number(entry.valor ?? 0);
      if (valor > 0) {
        ufTotals.set(uf, (ufTotals.get(uf) ?? 0) + valor);
      }
    });
    const tributosUF = Array.from(ufTotals.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 6);
    return { receitaTributos, cargaSerie, tributosUF };
  }, [trends.fiscal, current.grouped.fiscalTable]);
  const contabilCharts = useMemo(() => {
    const receitaLucro = trends.contabil.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      receita: Number(item.receitaLiquida ?? 0),
      lucro: Number(item.lucro ?? 0),
    }));
    const margemSerie = trends.contabil.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      margem: Number(item.margem ?? 0),
    }));
    const distribuicao = (current.grouped.contabilTable as Array<Record<string, unknown>>)
      .map((row) => {
        const entry = row as { empresa?: string; receitaLiquida?: number; lucroLiquido?: number };
        return {
          nome: entry.empresa ?? "Nao informado",
          receita: Number(entry.receitaLiquida ?? 0),
          lucro: Number(entry.lucroLiquido ?? 0),
        };
      })
      .sort((a, b) => b.receita - a.receita)
      .slice(0, 6);
    return { receitaLucro, margemSerie, distribuicao };
  }, [trends.contabil, current.grouped.contabilTable]);
  const folhaCharts = useMemo(() => {
    const custoSerie = trends.folha.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      custo: Number(item.custo ?? 0),
      percentual: Number(item.percentual ?? 0),
    }));
    const centros = (current.grouped.folhaTable as Array<Record<string, unknown>>)
      .map((row) => {
        const entry = row as { centro?: string; total?: number };
        return {
          nome: entry.centro ?? "Nao informado",
          total: Number(entry.total ?? 0),
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
    return { custoSerie, centros };
  }, [trends.folha, current.grouped.folhaTable]);
  const financeiroCharts = useMemo(() => {
    const fluxoSerie = trends.financeiro.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      ebitda: Number(item.ebitda ?? 0),
      caixa: Number(item.caixa ?? 0),
    }));
    const endividamentoSerie = trends.financeiro.map((item) => ({
      label: item.label ?? formatMonthLabel(item.mes ?? ""),
      endividamento: Number(item.endividamento ?? 0),
    }));
    return { fluxoSerie, endividamentoSerie };
  }, [trends.financeiro]);
  const handleFilterSelect = <K extends FilterKey>(key: K, value: DashboardFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };
  const handleClearFilters = () => {
    setFilters({
      periodo: "Todos",
      empresa: "Todas",
      uf: "Todas",
      regime: "Todos",
      centroCusto: "Todos",
    });
  };
  const highlightCards = useMemo(() => {
    const totals = current.totals;
    const previousTotals = previous?.totals;
    const percentDelta = (currentValue: number, previousValue?: number | null) => {
      if (previousValue === undefined || previousValue === null) return null;
      if (previousValue === 0) return currentValue === 0 ? 0 : null;
      return (currentValue - previousValue) / Math.abs(previousValue);
    };
    const pointsDelta = (currentValue: number, previousValue?: number | null) => {
      if (previousValue === undefined || previousValue === null) return null;
      return currentValue - previousValue;
    };
    const cards = [
      {
        id: "receita",
        title: "Receita Liquida",
        subtitle: "Performance Consolidada",
        value: formatCurrency(totals.receitaLiquida),
        delta: percentDelta(totals.receitaLiquida, previousTotals?.receitaLiquida),
        formatter: "percent" as ValueFormatter,
      },
      {
        id: "lucro",
        title: "Lucro Liquido",
        subtitle: "Resultado do Periodo",
        value: formatCurrency(totals.lucroLiquido),
        delta: percentDelta(totals.lucroLiquido, previousTotals?.lucroLiquido),
        formatter: "percent" as ValueFormatter,
      },
      {
        id: "margem",
        title: "Margem Liquida",
        subtitle: "Spread operacional",
        value: formatPercent(totals.margemLiquida),
        delta: pointsDelta(totals.margemLiquida, previousTotals?.margemLiquida),
        formatter: "pp" as ValueFormatter,
      },
      {
        id: "ebitda",
        title: "EBITDA Ajustado",
        subtitle: "Performance Financeira",
        value: formatCurrency(totals.financeiro.ebitda),
        delta: percentDelta(totals.financeiro.ebitda, previousTotals?.financeiro.ebitda),
        formatter: "percent" as ValueFormatter,
      },
    ];
    return cards.map((card) => {
      const style = highlightCardStyles[card.id] ?? fallbackHighlightStyle;
      const trend = getTrend(card.delta);
      return {
        ...card,
        change: formatHighlightChange(card.delta, card.formatter),
        trend,
        gradient: style.gradient,
        glow: style.glow,
        icon: style.icon,
        areaId: HIGHLIGHT_CARD_CATEGORY[card.id] ?? null,
      };
    });
  }, [current.totals, previous?.totals]);
  const metricsCards = useMemo(() => {
    const contributor = current.totals.tributosRanking[0];
    return kpis.map((kpi) => {
      const areaKey = normalizeAreaKey(kpi.area);
      const areaStyle = areaStyles[areaKey] ?? { gradient: "from-slate-700 to-slate-800", icon: Zap };
      const change = formatChangeValue(kpi.variacao.valor, kpi.variacao.formatter);
      const trend = getTrend(kpi.variacao.valor);
      const areaId = (CARD_CATEGORY[kpi.id] ?? areaIdMap[areaKey] ?? "geral") as TabId;
      const subtitle =
        kpi.id === "fiscal-ranking" && contributor
          ? `${contributor.empresa} \u2022 ${contributor.uf}`
          : kpi.secondary
            ? `${kpi.secondary.label}: ${formatDisplayValue(kpi.secondary.valor, kpi.secondary.formatter)}`
            : undefined;
      const sparkConfig = CARD_SPARKLINE_CONFIG[kpi.id];
      const sparklineData =
        sparkConfig && trends[sparkConfig.trend]
          ? trends[sparkConfig.trend].map((entry) => {
            const record = entry as Record<string, number | string>;
            return {
              label: entry.label ?? formatMonthLabel(entry.mes ?? ""),
              value: Number(record[sparkConfig.dataKey] ?? 0),
            };
          })
          : null;
      return {
        id: kpi.id,
        label: kpi.label,
        value: formatDisplayValue(kpi.valor, kpi.formatter),
        change,
        trend,
        gradient: areaStyle.gradient,
        icon: areaStyle.icon,
        category: kpi.area,
        areaId,
        subtitle,
        sparklineData,
        sparklineColor: sparkConfig?.color ?? "#22d3ee",
      };
    });
  }, [current.totals.tributosRanking, kpis, trends]);
  const visibleHighlightCards = useMemo(() => {
    if (activeTab === "geral") return [];
    return highlightCards.filter((card) => card.areaId === null || card.areaId === activeTab);
  }, [activeTab, highlightCards]);
  const filteredMetrics = useMemo(() => {
    if (activeTab === "geral") return [];
    return metricsCards.filter((metric) => metric.areaId === activeTab);
  }, [metricsCards, activeTab]);
  const renderTabContent = () => {
    const renderPlaceholder = (key: Exclude<TabId, "geral">) => (
      <section className="mt-6 rounded-2xl border border-dashed border-cyan-500/30 bg-slate-900/40 p-6 text-sm text-cyan-300/60">
        {AREA_PLACEHOLDER[key]}
      </section>
    );
    if (activeTab === "geral") {
      return (
        <Fragment>
          <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <ReceitaLucroLinha data={geralReceitaSerie} />
            <MargemArea data={geralReceitaSerie} />
            <TributosBar data={geralTributosPorTipo} />
            <ContribuintesPie data={geralContribuintes} />
          </section>
          <section className="mt-6 grid grid-cols-1 gap-6">
            <CustoReceitaBars data={geralCentros} />
          </section>
        </Fragment>
      );
    }
    if (activeTab === "fiscal") {
      const hasCharts =
        fiscalCharts.receitaTributos.some((item) => item.receita !== 0 || item.tributos !== 0) ||
        fiscalCharts.cargaSerie.length > 0 ||
        fiscalCharts.tributosUF.length > 0;
      if (!hasCharts) return renderPlaceholder("fiscal");
      return (
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <FiscalReceitaTributosChart data={fiscalCharts.receitaTributos} />
          <FiscalCargaTrendChart data={fiscalCharts.cargaSerie} />
          <FiscalTributosDistribuicaoChart data={fiscalCharts.tributosUF} />
        </section>
      );
    }
    if (activeTab === "contabil") {
      const hasCharts =
        contabilCharts.receitaLucro.length > 0 ||
        contabilCharts.margemSerie.length > 0 ||
        contabilCharts.distribuicao.length > 0;
      if (!hasCharts) return renderPlaceholder("contabil");
      return (
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <ContabilReceitaLucroChart data={contabilCharts.receitaLucro} />
          <ContabilMargemTrendChart data={contabilCharts.margemSerie} />
          <ContabilDistribuicaoChart data={contabilCharts.distribuicao} />
        </section>
      );
    }
    if (activeTab === "folha") {
      const hasCharts = folhaCharts.custoSerie.length > 0 || folhaCharts.centros.length > 0;
      if (!hasCharts) return renderPlaceholder("folha");
      return (
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <FolhaCustoTrendChart data={folhaCharts.custoSerie} />
          <FolhaCentroDistribuicaoChart data={folhaCharts.centros} />
        </section>
      );
    }
    if (activeTab === "financeiro") {
      const hasCharts = financeiroCharts.fluxoSerie.length > 0 || financeiroCharts.endividamentoSerie.length > 0;
      if (!hasCharts) return renderPlaceholder("financeiro");
      return (
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <FinanceiroFluxoBarChart data={financeiroCharts.fluxoSerie} />
          <FinanceiroEndividamentoChart data={financeiroCharts.endividamentoSerie} />
        </section>
      );
    }
    return null;
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 h-96 w-96 animate-pulse rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 animate-pulse rounded-full bg-purple-500/10 blur-3xl delay-700" />
        <div className="absolute left-1/2 top-1/2 h-96 w-96 animate-pulse rounded-full bg-blue-500/10 blur-3xl delay-1000" />
      </div>
      <div className="relative">
        <header className="relative border-b border-cyan-500/20 bg-gradient-to-r from-slate-900/90 via-slate-800/90 to-slate-900/90 shadow-2xl backdrop-blur-xl">
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-purple-500/5 to-blue-500/5" />
          <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-6 py-8">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 p-3 shadow-lg shadow-cyan-500/50">
                <Zap className="text-white" size={32} />
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-4xl font-bold text-transparent">
                  DashCount
                </h1>
                <p className="mt-1 flex items-center gap-2 text-sm text-cyan-300/70">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
                  Controller: Douglas Barros
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex md:flex-wrap md:items-center md:gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wide text-cyan-300/70">Periodo</div>
                  <select
                    value={filters.periodo}
                    onChange={(event) => setFilters((prev) => ({ ...prev, periodo: event.target.value }))}
                    className="rounded-xl border border-cyan-500/30 bg-slate-800/80 px-4 py-2 font-semibold text-cyan-100 shadow-lg transition-all backdrop-blur-sm hover:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  >
                    {periodOptions.map((period) => (
                      <option key={period} value={period}>
                        {formatPeriodOption(period)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-slate-800/80 px-4 py-2 text-sm font-semibold text-cyan-100 shadow-lg transition hover:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 md:hidden"
              >
                <Filter size={16} />
                Filtros
              </button>
            </div>
          </div>
        </header>
        {/* Filters drawer for mobile */}
        {isFiltersOpen ? (
          <div className="fixed inset-0 z-20 bg-slate-950/80 backdrop-blur-md md:hidden">
            <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border border-cyan-500/20 bg-slate-900/95 p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-cyan-100">Filtros</h2>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="rounded-full border border-cyan-500/30 p-2 text-cyan-200 hover:border-cyan-400/50 hover:text-cyan-100"
                >
                  <X size={16} />
                </button>
              </div>
              <FilterGrid
                filters={filters}
                onSelect={handleFilterSelect}
                onPeriodChange={(value) => setFilters((prev) => ({ ...prev, periodo: value }))}
                onClear={handleClearFilters}
                periodOptions={periodOptions}
              />
            </div>
          </div>
        ) : null}
        <main className="relative mx-auto max-w-7xl space-y-6 px-6 py-8">
          <section className="hidden rounded-2xl border border-cyan-500/20 bg-slate-900/60 p-6 shadow-2xl backdrop-blur-xl md:block">
            <FilterGrid
              filters={filters}
              onSelect={handleFilterSelect}
              onPeriodChange={(value) => setFilters((prev) => ({ ...prev, periodo: value }))}
              onClear={handleClearFilters}
              periodOptions={periodOptions}
            />
          </section>
          <section className="overflow-hidden rounded-2xl border border-cyan-500/20 bg-slate-900/60 shadow-2xl backdrop-blur-xl">
            <div className="flex overflow-x-auto">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-3 px-8 py-5 text-sm font-semibold transition-all duration-300 ${isActive ? "text-cyan-400" : "text-cyan-100/60 hover:bg-cyan-500/5 hover:text-cyan-100"
                      }`}
                  >
                    <Icon size={18} />
                    {tab.label}
                    {isActive ? (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-cyan-500 to-blue-500 shadow-lg shadow-cyan-500/50" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>
          {visibleHighlightCards.length > 0 ? (
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {visibleHighlightCards.map((card) => {
                const Icon = card.icon;
                const isHovered = hoveredCard === `highlight-${card.id}`;
                const changeClass =
                  card.trend === "up"
                    ? "bg-emerald-500/20 text-emerald-400"
                    : card.trend === "down"
                      ? "bg-rose-500/20 text-rose-400"
                      : "bg-cyan-500/20 text-cyan-400";
                return (
                  <div
                    key={card.id}
                    onMouseEnter={() => setHoveredCard(`highlight-${card.id}`)}
                    onMouseLeave={() => setHoveredCard(null)}
                    className={`group relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-slate-900/60 p-6 shadow-xl backdrop-blur-xl transition-all duration-500 ${isHovered ? `-translate-y-2 scale-[1.02] border-cyan-400/40 shadow-2xl ${card.glow}` : "hover:border-cyan-500/40"
                      }`}
                  >
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-0 transition-all duration-500 group-hover:opacity-10`}
                    />
                    <div className="relative">
                      <div className="mb-4 flex items-center justify-between">
                        <div
                          className={`rounded-xl bg-gradient-to-br ${card.gradient} p-3 shadow-lg transition-all duration-500 ${isHovered ? "scale-110 rotate-6" : ""
                            }`}
                        >
                          <Icon className="text-white" size={24} />
                        </div>
                        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold ${changeClass}`}>
                          {card.trend === "up" ? (
                            <ArrowUpRight className="h-4 w-4" />
                          ) : card.trend === "down" ? (
                            <ArrowDownRight className="h-4 w-4" />
                          ) : null}
                          {card.change}
                        </span>
                      </div>
                      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-cyan-300/60">
                        {card.subtitle}
                      </div>
                      <h3 className="mb-3 text-sm text-cyan-100/70">{card.title}</h3>
                      <p className="bg-gradient-to-r from-cyan-200 to-blue-200 bg-clip-text text-3xl font-bold text-transparent">
                        {card.value}
                      </p>
                    </div>
                  </div>
                );
              })}
            </section>
          ) : null}
          {filteredMetrics.length > 0 ? (
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredMetrics.map((metric) => {
                const Icon = metric.icon;
                const isHovered = hoveredCard === `metric-${metric.id}`;
                const changeClass =
                  metric.trend === "up"
                    ? "bg-emerald-500/20 text-emerald-400"
                    : metric.trend === "down"
                      ? "bg-rose-500/20 text-rose-400"
                      : "bg-cyan-500/20 text-cyan-400";
                return (
                  <div
                    key={metric.id}
                    onMouseEnter={() => setHoveredCard(`metric-${metric.id}`)}
                    onMouseLeave={() => setHoveredCard(null)}
                    className={`group relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-slate-900/60 p-6 shadow-xl backdrop-blur-xl transition-all duration-500 ${isHovered ? "z-10 -translate-y-2 scale-[1.02] border-cyan-400/50 shadow-2xl shadow-cyan-500/30" : "hover:border-cyan-500/30"
                      }`}
                  >
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${metric.gradient} opacity-0 transition-all duration-500 group-hover:opacity-10`}
                    />
                    <div className="relative">
                      <div className="mb-4 flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className={`rounded-xl bg-gradient-to-br ${metric.gradient} p-2.5 shadow-lg transition-all duration-500 ${isHovered ? "scale-110 rotate-12" : ""
                              }`}
                          >
                            <Icon className="text-white" size={20} />
                          </div>
                          <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-400">
                            {metric.category}
                          </span>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${changeClass}`}>{metric.change}</span>
                      </div>
                      <h4 className="mb-3 text-sm font-medium text-cyan-100/70">{metric.label}</h4>
                      {metric.subtitle ? <p className="mb-2 text-xs text-cyan-300/50">{metric.subtitle}</p> : null}
                      <p className="bg-gradient-to-r from-cyan-200 to-blue-200 bg-clip-text text-2xl font-bold text-transparent">
                        {metric.value}
                      </p>
                      {metric.sparklineData && metric.sparklineData.length > 1 ? (
                        <div className="mt-4">
                          <Sparkline data={metric.sparklineData} color={metric.sparklineColor} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </section>
          ) : null}
          {renderTabContent()}
        </main>
      </div>
    </div>
  );
};
type FilterGridProps = {
  filters: DashboardFilters;
  onSelect: <K extends FilterKey>(key: K, value: DashboardFilters[K]) => void;
  onPeriodChange: (value: string) => void;
  onClear: () => void;
  periodOptions: string[];
};
const FilterGrid = ({ filters, onSelect, onPeriodChange, onClear, periodOptions }: FilterGridProps) => (
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    <div className="flex flex-col gap-2">
      <label className="text-xs font-semibold uppercase tracking-wide text-cyan-300/70">Periodo</label>
      <select
        value={filters.periodo}
        onChange={(event) => onPeriodChange(event.target.value)}
        className="rounded-xl border border-cyan-500/30 bg-slate-800/80 px-4 py-2 font-semibold text-cyan-100 shadow-lg transition-all backdrop-blur-sm hover:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
      >
        {periodOptions.map((period) => (
          <option key={period} value={period}>
            {formatPeriodOption(period)}
          </option>
        ))}
      </select>
    </div>
    {(Object.keys(filterOptionLists) as FilterKey[]).map((key) => (
      <div key={key} className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-cyan-300/70">
          {key === "centroCusto" ? "Centro de custo" : key}
        </label>
        <select
          value={filters[key]}
          onChange={(event) => onSelect(key, event.target.value as never)}
          className="rounded-xl border border-cyan-500/30 bg-slate-800/80 px-4 py-2 font-semibold text-cyan-100 shadow-lg transition-all backdrop-blur-sm hover:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
        >
          {filterOptionLists[key].map((option) => (
            <option key={option?.toString()} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    ))}
    <div className="flex items-end">
      <button
        type="button"
        onClick={onClear}
        className="w-full rounded-xl border border-cyan-500/30 bg-slate-800/60 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:border-cyan-400/50 hover:text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
      >
        Limpar filtros
      </button>
    </div>
  </div>
);
export default Dashboard; 

