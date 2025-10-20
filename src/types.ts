export type EmpresaId = 'Matriz' | 'Filial 1' | 'Filial 2';
export type UfId = 'SP' | 'RJ' | 'MG';
export type RegimeTributario = 'Real' | 'Presumido' | 'Simples';
export type CentroCustoId =
  | 'Comercial'
  | 'Operações'
  | 'Admin'
  | 'Tecnologia';

export interface BaseRecord {
  data: string; // ISO date YYYY-MM-DD
  empresa: EmpresaId;
  unidade: string;
  uf: UfId;
  regime: RegimeTributario;
  centro_custo: CentroCustoId;
}

export interface FaturamentoRecord extends BaseRecord {
  ncm: string;
  receita_bruta: number;
  receita_liquida: number;
}

export interface ImpostoRecord extends BaseRecord {
  tributo_tipo: 'ICMS' | 'ISS' | 'PIS' | 'COFINS' | 'IPI' | 'IRPJ' | 'CSLL';
  valor: number;
}

export interface FolhaRecord extends BaseRecord {
  salarios: number;
  encargos_inss: number;
  encargos_fgts: number;
  decimo_terceiro: number;
  ferias: number;
  beneficios: number;
}

export interface FinanceiroRecord extends BaseRecord {
  entradas_op: number;
  saidas_op: number;
  outros_custos: number;
  divida_total: number;
  juros_mensais: number;
  depreciacao: number;
  amortizacao: number;
}

export interface PatrimonioRecord {
  mes: string; // YYYY-MM
  empresa: EmpresaId;
  patrimonio_liquido: number;
}

export interface DashboardFilters {
  periodo: string; // YYYY-MM
  empresa: EmpresaId | 'Todas';
  uf: UfId | 'Todas';
  regime: RegimeTributario | 'Todos';
  centroCusto: CentroCustoId | 'Todos';
}

export type ValueFormatter = 'currency' | 'percent' | 'pp' | 'text';

export type KpiArea = 'Fiscal' | 'Contábil' | 'Folha' | 'Financeiro';

export interface KpiCardData {
  id: string;
  area: KpiArea;
  label: string;
  valor: number | string;
  formatter: ValueFormatter;
  variacao: {
    valor: number;
    formatter: ValueFormatter;
  };
  secondary?: {
    label: string;
    valor: number;
    variacao: number;
    formatter: ValueFormatter;
  };
}

export interface Insight {
  title: string;
  detail: string;
}

export type MesSerie = { mes: string; receita: number; lucro: number; margem: number };
export type TributoTipo = { tipo: string; valor: number };
export type Contribuinte = { nome: string; valor: number };
export type CentroCusto = { centro: string; custo: number; receita: number };
