import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  ReferenceLine,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AreaChart as AreaIcon, BarChart3 as BarIcon, LineChart as LineIcon, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import type { MesSerie, TributoTipo, Contribuinte, CentroCusto } from '../types';
import { formatMonthLabel } from '../utils/format';

const fmtBRL = (n: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(n);
const fmtPct = (n: number) => `${(n * 100).toFixed(1)}%`;
const fmtNumber = (n: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(n);

type ValueFormatter = (value: number) => string;

const VALUE_FORMATTERS: Record<'currency' | 'percent' | 'number', ValueFormatter> = {
  currency: fmtBRL,
  percent: fmtPct,
  number: fmtNumber,
};

const chartPalette = ['#22d3ee', '#38bdf8', '#818cf8', '#f97316', '#34d399', '#c084fc'];

type ChartCardProps = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

const ChartCard = ({ title, subtitle, icon, actions, children }: ChartCardProps) => (
  <article className="group flex h-full flex-col rounded-2xl border border-slate-700/50 bg-slate-900/60 p-6 shadow-lg shadow-cyan-500/10 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-cyan-500/20">
    <header className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-3">
        {icon ? (
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-300">
            {icon}
          </span>
        ) : null}
        <div>
          <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
          {subtitle ? <p className="text-sm text-cyan-300/70">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
    <div className="flex-1">{children}</div>
  </article>
);

type TooltipItem = {
  value?: number;
  dataKey?: string | number;
  color?: string;
  name?: string;
  payload?: Record<string, unknown>;
};

type CustomTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: TooltipItem[];
  formatters: Record<string, ValueFormatter>;
  labelFormatter?: (label: string) => string;
};

const CustomTooltip = ({ active, label, payload = [], formatters, labelFormatter }: CustomTooltipProps) => {
  if (!active || payload.length === 0) {
    return null;
  }

  const dataPoint = (payload[0]?.payload ?? {}) as { __comparisons?: Record<string, number | null> };
  const comparisons = dataPoint.__comparisons ?? {};
  const resolvedLabel = labelFormatter ? labelFormatter(label ?? "") : label;

  return (
    <div className="w-60 rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-4 text-sm text-slate-100 shadow-xl shadow-cyan-500/20 backdrop-blur-md">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-cyan-300/70">{resolvedLabel}</div>
      <ul className="space-y-2">
        {payload.map((item) => {
          if (typeof item.value !== "number") return null;
          const key = String(item.dataKey ?? "");
          const formatter = formatters[key] ?? ((value: number) => value.toLocaleString("pt-BR"));
          const formattedValue = formatter(item.value);
          const diff = comparisons[key];

          const badge =
            typeof diff === "number"
              ? (() => {
                  const diffFormatter = formatters[key] ?? ((value: number) =>
                    value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })
                  );
                  const formattedDiff = diffFormatter(diff);
                  const isPositive = diff > 0;
                  const isNegative = diff < 0;
                  const badgeClass = isPositive
                    ? "bg-emerald-500/15 text-emerald-300"
                    : isNegative
                      ? "bg-rose-500/15 text-rose-300"
                      : "bg-slate-700/60 text-slate-200";
                  const prefix = isPositive ? "+" : isNegative ? "-" : "~";
                  return (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}>
                      <span>{prefix}</span>
                      <span>{formattedDiff}</span>
                    </span>
                  );
                })()
              : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/70 px-2 py-0.5 text-[11px] text-cyan-200/70">
                    Sem historico
                  </span>
                );

          return (
            <li key={key} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color ?? "#22d3ee" }} />
                <span className="text-xs text-slate-300">{item.name ?? key}</span>
              </div>
              <div className="text-right">
                <div className="font-semibold text-slate-100">{formattedValue}</div>
                <div>{badge}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const PERIOD_OPTIONS = [3, 6, 12] as const;
type PeriodOption = (typeof PERIOD_OPTIONS)[number];

const PeriodPicker = ({
  value,
  onChange,
  maxLength,
}: {
  value: PeriodOption;
  onChange: (value: PeriodOption) => void;
  maxLength: number;
}) => (
  <div className="inline-flex rounded-full border border-cyan-500/30 bg-slate-900/70 p-1 text-xs shadow-inner shadow-cyan-500/10">
    {PERIOD_OPTIONS.map((option) => {
      const disabled = maxLength < option;
      const isActive = value === option;
      return (
        <button
          key={option}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option)}
          className={`min-w-[64px] rounded-full px-3 py-1 font-semibold transition-all duration-200 ${
            disabled
              ? 'cursor-not-allowed text-slate-600'
              : isActive
                ? 'bg-cyan-500/20 text-cyan-300 shadow shadow-cyan-500/30'
                : 'text-slate-400 hover:bg-cyan-500/10 hover:text-cyan-200'
          }`}
        >
          {option}M
        </button>
      );
    })}
  </div>
);

const VIEW_OPTIONS = [
  { id: 'line', label: 'Linhas', icon: <LineIcon className="h-4 w-4" /> },
  { id: 'area', label: 'Areas', icon: <AreaIcon className="h-4 w-4" /> },
  { id: 'bar', label: 'Barras', icon: <BarIcon className="h-4 w-4" /> },
] as const;

type ViewMode = (typeof VIEW_OPTIONS)[number]['id'];

const ViewToggle = ({ value, onChange }: { value: ViewMode; onChange: (value: ViewMode) => void }) => (
  <div className="inline-flex rounded-full border border-cyan-500/30 bg-slate-900/70 p-1 text-xs shadow-inner shadow-cyan-500/10">
    {VIEW_OPTIONS.map((option) => {
      const isActive = value === option.id;
      return (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-all duration-200 ${
            isActive
              ? 'bg-cyan-500/20 text-cyan-300 shadow shadow-cyan-500/30'
              : 'text-slate-400 hover:bg-cyan-500/10 hover:text-cyan-200'
          }`}
        >
          {option.icon}
          <span>{option.label}</span>
        </button>
      );
    })}
  </div>
);

type SparklinePoint = { label: string; value: number };

export const Sparkline = ({ data, color = '#22d3ee' }: { data: SparklinePoint[]; color?: string }) => (
  <ResponsiveContainer width="100%" height={36}>
    <LineChart data={data}>
      <Line
        type="monotone"
        dataKey="value"
        stroke={color}
        strokeWidth={2.5}
        dot={false}
        isAnimationActive
        animationDuration={400}
        animationEasing="ease-in-out"
      />
    </LineChart>
  </ResponsiveContainer>
);

const enrichWithComparisons = <T extends Record<string, number | string>>(
  points: T[],
  dataKeys: string[],
): Array<T & { __comparisons: Record<string, number | null> }> =>
  points.map((point, index, array) => {
    const comparisons: Record<string, number | null> = {};
    dataKeys.forEach((key) => {
      const current = typeof point[key] === 'number' ? (point[key] as number) : null;
      const previous = typeof array[index - 1]?.[key] === 'number' ? (array[index - 1][key] as number) : null;
      comparisons[key] = current !== null && previous !== null ? current - previous : null;
    });
    return {
      ...point,
      __comparisons: comparisons,
    };
  });

type ReceitaLucroLinhaProps = {
  data: MesSerie[];
};

export const ReceitaLucroLinha = ({ data }: ReceitaLucroLinhaProps) => {
  const receitaGradientId = useId();
  const lucroGradientId = useId();
  const [view, setView] = useState<ViewMode>('line');
  const [period, setPeriod] = useState<PeriodOption>(PERIOD_OPTIONS[0]);
  const [barHoverIndex, setBarHoverIndex] = useState<number | null>(null);

  const sortedData = useMemo(() => [...data].sort((a, b) => a.mes.localeCompare(b.mes)), [data]);
  const filtered = useMemo(
    () => sortedData.slice(-Math.min(period, sortedData.length)),
    [sortedData, period],
  );
  const chartData = useMemo(
    () => enrichWithComparisons(filtered, ['receita', 'lucro']),
    [filtered],
  );
  const hasData = chartData.length > 0;

  return (
    <ChartCard
      title="Receita x Lucro"
      subtitle="Ultimos periodos remapeados"
      icon={<TrendingUp className="h-5 w-5" />}
      actions={
        <div className="flex flex-wrap items-center gap-3">
          <PeriodPicker value={period} onChange={setPeriod} maxLength={sortedData.length} />
          <ViewToggle value={view} onChange={setView} />
        </div>
      }
    >
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <defs>
                <linearGradient id={receitaGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id={lucroGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(34,211,238,0.15)" />
              <XAxis dataKey="mes" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ receita: VALUE_FORMATTERS.currency, lucro: VALUE_FORMATTERS.currency }}
                    labelFormatter={formatMonthLabel}
                  />
                }
                cursor={{ stroke: 'rgba(34,211,238,0.3)', strokeWidth: 1.5 }}
              />
              <Legend />
              {view === 'line' ? (
                <>
                  <Line
                    type="monotone"
                    dataKey="receita"
                    name="Receita liquida"
                    stroke="#22d3ee"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  />
                  <Line
                    type="monotone"
                    dataKey="lucro"
                    name="Lucro"
                    stroke="#34d399"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  />
                </>
              ) : null}
              {view === 'area' ? (
                <>
                  <Area
                    type="monotone"
                    dataKey="receita"
                    name="Receita liquida"
                    stroke="#22d3ee"
                    strokeWidth={3}
                    fill={`url(#${receitaGradientId})`}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  />
                  <Area
                    type="monotone"
                    dataKey="lucro"
                    name="Lucro"
                    stroke="#34d399"
                    strokeWidth={3}
                    fill={`url(#${lucroGradientId})`}
                    activeDot={{ r: 6 }}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  />
                </>
              ) : null}
              {view === 'bar' ? (
                <>
                  <Bar
                    dataKey="receita"
                    name="Receita liquida"
                    fill={`url(#${receitaGradientId})`}
                    radius={[10, 10, 6, 6]}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`receita-${entry.mes}`}
                        opacity={barHoverIndex === null || barHoverIndex === index ? 1 : 0.35}
                        onMouseEnter={() => setBarHoverIndex(index)}
                        onMouseLeave={() => setBarHoverIndex(null)}
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="lucro"
                    name="Lucro"
                    fill={`url(#${lucroGradientId})`}
                    radius={[10, 10, 6, 6]}
                    isAnimationActive
                    animationDuration={450}
                    animationEasing="ease-in-out"
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`lucro-${entry.mes}`}
                        opacity={barHoverIndex === null || barHoverIndex === index ? 1 : 0.35}
                        onMouseEnter={() => setBarHoverIndex(index)}
                        onMouseLeave={() => setBarHoverIndex(null)}
                      />
                    ))}
                  </Bar>
                </>
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type MargemAreaProps = {
  data: MesSerie[];
};

export const MargemArea = ({ data }: MargemAreaProps) => {
  const gradientId = useId();
  const [period, setPeriod] = useState<PeriodOption>(PERIOD_OPTIONS[0]);
  const sortedData = useMemo(() => [...data].sort((a, b) => a.mes.localeCompare(b.mes)), [data]);
  const filtered = useMemo(
    () => sortedData.slice(-Math.min(period, sortedData.length)),
    [sortedData, period],
  );
  const chartData = useMemo(() => enrichWithComparisons(filtered, ['margem']), [filtered]);
  const hasData = chartData.length > 0;
  const latestValue = filtered[filtered.length - 1]?.margem ?? 0;
  const meta = 0.393;

  return (
    <ChartCard
      title="Margem Operacional"
      subtitle="Meta vs realizado"
      icon={<TrendingUp className="h-5 w-5" />}
      actions={<PeriodPicker value={period} onChange={setPeriod} maxLength={sortedData.length} />}
    >
      {hasData ? (
        <>
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <p className="text-sm text-cyan-300/70">Margem atual</p>
            <p className="text-3xl font-bold text-slate-100">{fmtPct(latestValue)}</p>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                latestValue >= meta
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              Meta: {fmtPct(meta)}
            </span>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer>
              <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.9} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(129,140,248,0.2)" />
                <XAxis dataKey="mes" stroke="#c7d2fe" tickMargin={10} />
                <YAxis tickFormatter={fmtPct} stroke="#c7d2fe" domain={[0, 1]} tickMargin={10} />
                <Tooltip
                  content={
                    <CustomTooltip
                      formatters={{ margem: VALUE_FORMATTERS.percent }}
                      labelFormatter={formatMonthLabel}
                    />
                  }
                  cursor={{ stroke: 'rgba(129,140,248,0.35)', strokeWidth: 1.5 }}
                />
                <ReferenceLine
                  y={meta}
                  stroke="#facc15"
                  strokeDasharray="4 6"
                  label={{ value: 'Meta', position: 'top', fill: '#facc15', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="margem"
                  name="Margem"
                  stroke="#818cf8"
                  strokeWidth={3}
                  fill={`url(#${gradientId})`}
                  activeDot={{ r: 6 }}
                  isAnimationActive
                  animationDuration={450}
                  animationEasing="ease-in-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type TributosBarProps = {
  data: TributoTipo[];
};

export const TributosBar = ({ data }: TributosBarProps) => {
  const gradientId = useId();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartData = useMemo(
    () => data.map((item) => ({ ...item, __comparisons: { valor: null } })),
    [data],
  );
  const hasData = chartData.length > 0;

  return (
    <ChartCard
      title="Tributos por tipo"
      subtitle="Consolidacao do periodo"
      icon={<BarIcon className="h-5 w-5" />}
    >
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f472b6" stopOpacity={0.85} />
                  <stop offset="95%" stopColor="#f472b6" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(244,114,182,0.15)" />
              <XAxis dataKey="tipo" stroke="#fbcfe8" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#fbcfe8" width={90} tickMargin={10} />
              <Tooltip
                content={<CustomTooltip formatters={{ valor: VALUE_FORMATTERS.currency }} labelFormatter={(label) => label} />}
                cursor={{ fill: 'rgba(244,114,182,0.1)' }}
              />
              <Bar
                dataKey="valor"
                name="Valor"
                fill={`url(#${gradientId})`}
                radius={[10, 10, 6, 6]}
                isAnimationActive
                animationDuration={420}
                animationEasing="ease-in-out"
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={entry.tipo}
                    opacity={hoveredIndex === null || hoveredIndex === index ? 1 : 0.35}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type ContribuintesPieProps = {
  data: Contribuinte[];
};

export const ContribuintesPie = ({ data }: ContribuintesPieProps) => {
  const [selected, setSelected] = useState<Contribuinte | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const total = data.reduce((acc, item) => acc + item.valor, 0);
  const chartData = useMemo(
    () => data.map((item) => ({ ...item, __comparisons: { valor: null } })),
    [data],
  );
  const hasData = chartData.length > 0;

  const drilldownSeries = useMemo(() => {
    if (!selected) return [];
    const base = selected.valor;
    // TODO: substituir por serie real quando disponivel no backend financeiro
    return Array.from({ length: 4 }).map((_, index) => ({
      label: formatMonthLabel(`2025-0${7 + index}`),
      value: Math.max(base * (0.85 + index * 0.08), 0),
    }));
  }, [selected]);

  return (
    <ChartCard
      title="Participacao por contribuinte"
      subtitle="Receita operacional"
      icon={<PieIcon className="h-5 w-5" />}
    >
      {hasData ? (
        <>
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <PieChart margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
                <Tooltip
                  content={
                    <CustomTooltip
                      formatters={{ valor: VALUE_FORMATTERS.currency }}
                      labelFormatter={() => `Total: ${fmtBRL(total)}`}
                    />
                  }
                />
                <Pie
                  data={chartData}
                  dataKey="valor"
                  nameKey="nome"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={4}
                  isAnimationActive
                  animationDuration={420}
                  animationEasing="ease-in-out"
                  onClick={(_, index) => {
                    const slice = data[index];
                    setSelected(slice);
                    window.dispatchEvent(new CustomEvent('contribuintesPie:onSelect', { detail: slice?.nome }));
                  }}
                  onMouseEnter={(_, index) => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={entry.nome}
                      fill={chartPalette[index % chartPalette.length]}
                      opacity={hoveredIndex === null || hoveredIndex === index ? 1 : 0.35}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          {selected ? (
            <div className="mt-4 rounded-xl border border-cyan-500/20 bg-slate-900/70 p-4 shadow-inner shadow-cyan-500/10">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-cyan-200">{selected.nome}</p>
                  <p className="text-xs text-cyan-300/60">Participacao: {fmtPct(total === 0 ? 0 : selected.valor / total)}</p>
                </div>
                <span className="rounded-full bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                  {fmtBRL(selected.valor)}
                </span>
              </div>
              {drilldownSeries.length > 0 ? (
                <Sparkline data={drilldownSeries} color="#f472b6" />
              ) : (
                <p className="text-xs text-cyan-300/60">Sem historico disponivel para detalhar.</p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-xs text-cyan-300/60">Clique em um segmento para detalhar o contribuinte.</p>
          )}
        </>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type CustoReceitaBarsProps = {
  data: CentroCusto[];
};

export const CustoReceitaBars = ({ data }: CustoReceitaBarsProps) => {
  const receitaGradientId = useId();
  const custoGradientId = useId();
  const [hovered, setHovered] = useState<{ key: 'receita' | 'custo'; index: number } | null>(null);
  const chartData = useMemo(() => enrichWithComparisons(data, ['receita', 'custo']), [data]);
  const hasData = chartData.length > 0;

  return (
    <ChartCard
      title="Receita x Custo por centro"
      subtitle="Comparativo consolidado"
      icon={<BarIcon className="h-5 w-5" />}
    >
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <defs>
                <linearGradient id={receitaGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.85} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id={custoGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.85} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(14,165,233,0.1)" />
              <XAxis dataKey="centro" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ receita: VALUE_FORMATTERS.currency, custo: VALUE_FORMATTERS.currency }}
                    labelFormatter={(label) => label}
                  />
                }
                cursor={{ fill: 'rgba(34,211,238,0.08)' }}
              />
              <Legend />
              <Bar
                dataKey="receita"
                name="Receita"
                fill={`url(#${receitaGradientId})`}
                radius={[10, 10, 6, 6]}
                isAnimationActive
                animationDuration={420}
                animationEasing="ease-in-out"
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`receita-${entry.centro}`}
                    opacity={hovered === null || hovered.index === index ? 1 : 0.35}
                    onMouseEnter={() => setHovered({ key: 'receita', index })}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </Bar>
              <Bar
                dataKey="custo"
                name="Custo"
                fill={`url(#${custoGradientId})`}
                radius={[10, 10, 6, 6]}
                isAnimationActive
                animationDuration={420}
                animationEasing="ease-in-out"
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`custo-${entry.centro}`}
                    opacity={hovered === null || hovered.index === index ? 0.9 : 0.35}
                    onMouseEnter={() => setHovered({ key: 'custo', index })}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

// Fiscal detail charts -------------------------------------------------------

type FiscalReceitaTributosPoint = { label: string; receita: number; tributos: number };

export const FiscalReceitaTributosChart = ({ data }: { data: FiscalReceitaTributosPoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="Receita vs Tributos" subtitle="Serie mensal" icon={<BarIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(34,211,238,0.12)" />
              <XAxis dataKey="label" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ receita: VALUE_FORMATTERS.currency, tributos: VALUE_FORMATTERS.currency }}
                    labelFormatter={(label) => label}
                  />
                }
                cursor={{ fill: 'rgba(34,211,238,0.08)' }}
              />
              <Legend />
              <Bar dataKey="receita" name="Receita" fill="#22d3ee" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
              <Bar dataKey="tributos" name="Tributos" fill="#f472b6" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type FiscalCargaPoint = { label: string; carga: number };

export const FiscalCargaTrendChart = ({ data }: { data: FiscalCargaPoint[] }) => {
  const hasData = data.length > 0;
  const meta = 0.35;

  return (
    <ChartCard title="Carga tributaria" subtitle="Serie percentual" icon={<LineIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(129,140,248,0.2)" />
              <XAxis dataKey="label" stroke="#c7d2fe" tickMargin={10} />
              <YAxis tickFormatter={fmtPct} stroke="#c7d2fe" tickMargin={10} domain={[0, 'auto']} />
              <Tooltip content={<CustomTooltip formatters={{ carga: VALUE_FORMATTERS.percent }} labelFormatter={(label) => label} />} />
              <ReferenceLine
                y={meta}
                stroke="#facc15"
                strokeDasharray="4 6"
                label={{ value: 'Meta', position: 'top', fill: '#facc15', fontSize: 12 }}
              />
              <Line
                type="monotone"
                dataKey="carga"
                name="Carga"
                stroke="#818cf8"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive
                animationDuration={420}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type FiscalDistribuicaoPoint = { nome: string; valor: number };

export const FiscalTributosDistribuicaoChart = ({ data }: { data: FiscalDistribuicaoPoint[] }) => {
  const hasData = data.length > 0;
  const total = data.reduce((sum, item) => sum + item.valor, 0);

  return (
    <ChartCard title="Tributos por UF" subtitle="Participacao atual" icon={<PieIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <PieChart margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ valor: VALUE_FORMATTERS.currency }}
                    labelFormatter={() => `Total: ${fmtBRL(total)}`}
                  />
                }
              />
              <Pie data={data} dataKey="valor" nameKey="nome" innerRadius={60} outerRadius={90} paddingAngle={3}>
                {data.map((entry, index) => (
                  <Cell key={entry.nome} fill={chartPalette[index % chartPalette.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

// Contabil detail charts -----------------------------------------------------

type ContabilSeriePoint = { label: string; receita: number; lucro: number };

export const ContabilReceitaLucroChart = ({ data }: { data: ContabilSeriePoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="Receita liquida x Lucro" subtitle="Serie mensal" icon={<AreaIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(34,211,238,0.15)" />
              <XAxis dataKey="label" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ receita: VALUE_FORMATTERS.currency, lucro: VALUE_FORMATTERS.currency }}
                    labelFormatter={(label) => label}
                  />
                }
                cursor={{ stroke: 'rgba(34,211,238,0.3)', strokeWidth: 1.5 }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="receita"
                name="Receita"
                stroke="#22d3ee"
                strokeWidth={3}
                fill="rgba(34,211,238,0.25)"
                isAnimationActive
                animationDuration={420}
              />
              <Line
                type="monotone"
                dataKey="lucro"
                name="Lucro"
                stroke="#34d399"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive
                animationDuration={420}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type ContabilMargemPoint = { label: string; margem: number };

export const ContabilMargemTrendChart = ({ data }: { data: ContabilMargemPoint[] }) => {
  const hasData = data.length > 0;
  const meta = 0.22;

  return (
    <ChartCard title="Margem contabil" subtitle="Meta vs realizado" icon={<TrendingUp className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(129,140,248,0.2)" />
              <XAxis dataKey="label" stroke="#c7d2fe" tickMargin={10} />
              <YAxis tickFormatter={fmtPct} stroke="#c7d2fe" tickMargin={10} domain={[0, 'auto']} />
              <Tooltip content={<CustomTooltip formatters={{ margem: VALUE_FORMATTERS.percent }} labelFormatter={(label) => label} />} />
              <ReferenceLine
                y={meta}
                stroke="#facc15"
                strokeDasharray="4 6"
                label={{ value: 'Meta', position: 'top', fill: '#facc15', fontSize: 12 }}
              />
              <Line
                type="monotone"
                dataKey="margem"
                name="Margem"
                stroke="#818cf8"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive
                animationDuration={420}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type ContabilDistribuicaoPoint = { nome: string; receita: number; lucro: number };

export const ContabilDistribuicaoChart = ({ data }: { data: ContabilDistribuicaoPoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="Resultado por empresa" subtitle="Receita x lucro" icon={<BarIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(37,99,235,0.15)" />
              <XAxis dataKey="nome" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ receita: VALUE_FORMATTERS.currency, lucro: VALUE_FORMATTERS.currency }}
                    labelFormatter={(label) => label}
                  />
                }
                cursor={{ fill: 'rgba(37,99,235,0.08)' }}
              />
              <Legend />
              <Bar dataKey="receita" name="Receita" fill="#38bdf8" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
              <Bar dataKey="lucro" name="Lucro" fill="#34d399" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

// Folha detail charts --------------------------------------------------------

type FolhaCustoPoint = { label: string; custo: number; percentual: number };

export const FolhaCustoTrendChart = ({ data }: { data: FolhaCustoPoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="Custo de pessoal" subtitle="Serie mensal" icon={<AreaIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(244,114,182,0.15)" />
              <XAxis dataKey="label" stroke="#fbcfe8" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#fbcfe8" width={90} tickMargin={10} yAxisId="left" />
              <YAxis
                orientation="right"
                tickFormatter={fmtPct}
                stroke="#c7d2fe"
                tickMargin={10}
                yAxisId="right"
              />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ custo: VALUE_FORMATTERS.currency, percentual: VALUE_FORMATTERS.percent }}
                    labelFormatter={(label) => label}
                  />
                }
              />
              <Legend />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="custo"
                name="Custo"
                stroke="#c084fc"
                strokeWidth={3}
                fill="rgba(192,132,252,0.25)"
                isAnimationActive
                animationDuration={420}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="percentual"
                name="Percentual"
                stroke="#38bdf8"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive
                animationDuration={420}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type FolhaCentroPoint = { nome: string; total: number };

export const FolhaCentroDistribuicaoChart = ({ data }: { data: FolhaCentroPoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="Centros de custo" subtitle="Top contribuidores" icon={<BarIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(192,132,252,0.15)" />
              <XAxis dataKey="nome" stroke="#cbd5f5" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#cbd5f5" width={90} tickMargin={10} />
              <Tooltip content={<CustomTooltip formatters={{ total: VALUE_FORMATTERS.currency }} labelFormatter={(label) => label} />} />
              <Bar dataKey="total" name="Total" fill="#c084fc" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

// Financeiro detail charts ---------------------------------------------------

type FinanceiroFluxoPoint = { label: string; ebitda: number; caixa: number };

export const FinanceiroFluxoBarChart = ({ data }: { data: FinanceiroFluxoPoint[] }) => {
  const hasData = data.length > 0;

  return (
    <ChartCard title="EBITDA x Caixa" subtitle="Fluxo operacional" icon={<BarIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(56,189,248,0.15)" />
              <XAxis dataKey="label" stroke="#bae6fd" tickMargin={10} />
              <YAxis tickFormatter={fmtBRL} stroke="#bae6fd" width={90} tickMargin={10} />
              <Tooltip
                content={
                  <CustomTooltip
                    formatters={{ ebitda: VALUE_FORMATTERS.currency, caixa: VALUE_FORMATTERS.currency }}
                    labelFormatter={(label) => label}
                  />
                }
              />
              <Legend />
              <Bar dataKey="ebitda" name="EBITDA" fill="#22d3ee" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
              <Bar dataKey="caixa" name="Caixa" fill="#34d399" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={420} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};

type FinanceiroEndividamentoPoint = { label: string; endividamento: number };

export const FinanceiroEndividamentoChart = ({ data }: { data: FinanceiroEndividamentoPoint[] }) => {
  const hasData = data.length > 0;
  const alerta = 0.4;

  return (
    <ChartCard title="Endividamento" subtitle="Serie percentual" icon={<LineIcon className="h-5 w-5" />}>
      {hasData ? (
        <div className="h-[280px] w-full">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 10, right: 30, left: 30, bottom: 20 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(248,113,113,0.2)" />
              <XAxis dataKey="label" stroke="#fda4af" tickMargin={10} />
              <YAxis tickFormatter={fmtPct} stroke="#fda4af" tickMargin={10} domain={[0, 'auto']} />
              <Tooltip content={<CustomTooltip formatters={{ endividamento: VALUE_FORMATTERS.percent }} labelFormatter={(label) => label} />} />
              <ReferenceLine
                y={alerta}
                stroke="#f87171"
                strokeDasharray="4 6"
                label={{ value: 'Alerta', position: 'top', fill: '#f87171', fontSize: 12 }}
              />
              <Line
                type="monotone"
                dataKey="endividamento"
                name="Endividamento"
                stroke="#f97316"
                strokeWidth={3}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
                isAnimationActive
                animationDuration={420}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-sm text-cyan-300/60">Sem dados suficientes para desenhar o grafico.</p>
      )}
    </ChartCard>
  );
};
