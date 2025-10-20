const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

export const formatCurrency = (value: number) => currencyFormatter.format(value);

export const formatPercent = (value: number) => percentFormatter.format(value);

export const formatPercentPoints = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)} p.p.`;

export const formatSignedCurrency = (value: number) =>
  `${value >= 0 ? '+' : '-'}${currencyFormatter.format(Math.abs(value))}`;

export const formatSignedNumber = (value: number, decimals = 1) =>
  `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}`;

export const formatMonthLabel = (month: string) => {
  const [year, monthIndex] = month.split('-').map(Number);
  const date = new Date(year, monthIndex - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
};
