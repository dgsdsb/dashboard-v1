import fs from 'fs';
import path from 'path';

const months = [
  { key: '2024-02', totalGross: 4600000 },
  { key: '2024-03', totalGross: 4750000 },
  { key: '2024-04', totalGross: 4900000 },
  { key: '2024-05', totalGross: 5100000 },
  { key: '2024-06', totalGross: 4850000 },
  { key: '2024-07', totalGross: 5000000 },
];

const empresas = [
  { nome: 'Matriz', unidade: 'Matriz', uf: 'SP', regime: 'Real', weight: 0.45, discountRate: 0.09, debtRatio: 0.34, patrimonioBase: 5500000 },
  { nome: 'Filial 1', unidade: 'Filial 1', uf: 'RJ', regime: 'Presumido', weight: 0.32, discountRate: 0.07, debtRatio: 0.29, patrimonioBase: 3600000 },
  { nome: 'Filial 2', unidade: 'Filial 2', uf: 'MG', regime: 'Simples', weight: 0.23, discountRate: 0.06, debtRatio: 0.26, patrimonioBase: 2900000 },
];

const centrosCusto = [
  { id: 'Comercial', weight: 0.34, payrollRatio: 0.18, costRatio: 0.20, depreciacaoRate: 0.018, amortizacaoRate: 0.012, ncms: ['6201.10', '8599.11', '9987.00'] },
  { id: 'Operações', weight: 0.36, payrollRatio: 0.24, costRatio: 0.24, depreciacaoRate: 0.022, amortizacaoRate: 0.015, ncms: ['8419.81', '8421.39', '9987.91'] },
  { id: 'Admin', weight: 0.17, payrollRatio: 0.21, costRatio: 0.16, depreciacaoRate: 0.014, amortizacaoRate: 0.010, ncms: ['4901.99', '9983.22', '9987.92'] },
  { id: 'Tecnologia', weight: 0.13, payrollRatio: 0.22, costRatio: 0.18, depreciacaoRate: 0.028, amortizacaoRate: 0.019, ncms: ['8471.80', '8523.49', '9986.01'] },
];

const tributoRates = {
  Real: 0.18,
  Presumido: 0.13,
  Simples: 0.09,
};

const tributoDistribuicao = {
  Real: { ICMS: 0.28, ISS: 0.08, PIS: 0.08, COFINS: 0.16, IPI: 0.09, IRPJ: 0.19, CSLL: 0.12 },
  Presumido: { ICMS: 0.34, ISS: 0.13, PIS: 0.12, COFINS: 0.19, IPI: 0.03, IRPJ: 0.11, CSLL: 0.08 },
  Simples: { ICMS: 0.22, ISS: 0.22, PIS: 0.16, COFINS: 0.20, IPI: 0.02, IRPJ: 0.10, CSLL: 0.08 },
};

const interestRate = 0.012; // 1.2% ao mês

const round = (value) => Number(value.toFixed(2));

const createDailySeries = (total, parts) => {
  if (total === 0) {
    return Array(parts).fill(0);
  }
  const randomWeights = Array.from({ length: parts }, () => 0.9 + Math.random() * 0.2);
  const sumWeights = randomWeights.reduce((acc, item) => acc + item, 0);
  return randomWeights.map((weight) => (total * weight) / sumWeights);
};

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const faturamento = [];
const impostos = [];
const folha = [];
const financeiro = [];
const patrimonio = [];

months.forEach((month, indexMes) => {
  const [anoStr, mesStr] = month.key.split('-');
  const ano = Number(anoStr);
  const mesNumero = Number(mesStr) - 1;
  const diasNoMes = new Date(ano, mesNumero + 1, 0).getDate();

  empresas.forEach((empresa) => {
    const patrimonioFactor = 0.98 + indexMes * 0.012;
    const patrimonioMensal = round(empresa.patrimonioBase * patrimonioFactor);
    patrimonio.push({
      mes: month.key,
      empresa: empresa.nome,
      patrimonio_liquido: patrimonioMensal,
    });

    centrosCusto.forEach((centro) => {
      const totalBrutoMensal = month.totalGross * empresa.weight * centro.weight;
      if (totalBrutoMensal === 0) {
        return;
      }

      const serieDiariaBruta = createDailySeries(totalBrutoMensal, diasNoMes);
      const totalLiquidoMensal = totalBrutoMensal * (1 - empresa.discountRate);

      const totalFolhaMensal = totalBrutoMensal * centro.payrollRatio;
      const salariosMensal = totalFolhaMensal * 0.68;
      const inssMensal = totalFolhaMensal * 0.12;
      const fgtsMensal = totalFolhaMensal * 0.05;
      const decimoMensal = totalFolhaMensal * 0.06;
      const feriasMensal = totalFolhaMensal * 0.05;
      const beneficiosMensal = totalFolhaMensal * 0.04;

      const custosOutrosMensal = totalBrutoMensal * centro.costRatio;
      const depreciacaoMensal = custosOutrosMensal * centro.depreciacaoRate;
      const amortizacaoMensal = custosOutrosMensal * centro.amortizacaoRate;
      const dividaMensal = month.totalGross * empresa.debtRatio * centro.weight;
      const jurosMensal = dividaMensal * interestRate;

      const entradasOpMensal = totalLiquidoMensal * (0.97 + (Math.random() - 0.5) * 0.04);
      const saidasOpMensal = totalFolhaMensal + custosOutrosMensal;

      const taxaTributo = tributoRates[empresa.regime];
      const distribuicaoTributo = tributoDistribuicao[empresa.regime];

      serieDiariaBruta.forEach((receitaBruta, diaIndice) => {
        const data = new Date(ano, mesNumero, diaIndice + 1);
        const proporcao = receitaBruta / totalBrutoMensal;
        const receitaLiquida = totalLiquidoMensal * proporcao;

        const folhaTotal = totalFolhaMensal * proporcao;
        const salarios = salariosMensal * proporcao;
        const encargosInss = inssMensal * proporcao;
        const encargosFgts = fgtsMensal * proporcao;
        const decimoTerceiro = decimoMensal * proporcao;
        const ferias = feriasMensal * proporcao;
        const beneficios = beneficiosMensal * proporcao;

        const outrosCustos = custosOutrosMensal * proporcao;
        const depreciacao = depreciacaoMensal * proporcao;
        const amortizacao = amortizacaoMensal * proporcao;

        const entradasOp = entradasOpMensal * proporcao;
        const saidasOp = saidasOpMensal * proporcao;

        const tributosTotais = receitaBruta * taxaTributo;

        faturamento.push({
          data: data.toISOString().slice(0, 10),
          empresa: empresa.nome,
          unidade: empresa.unidade,
          uf: empresa.uf,
          regime: empresa.regime,
          centro_custo: centro.id,
          ncm: centro.ncms[diaIndice % centro.ncms.length],
          receita_bruta: round(receitaBruta),
          receita_liquida: round(receitaLiquida),
        });

        Object.entries(distribuicaoTributo).forEach(([tributoTipo, peso]) => {
          impostos.push({
            data: data.toISOString().slice(0, 10),
            empresa: empresa.nome,
            unidade: empresa.unidade,
            uf: empresa.uf,
            regime: empresa.regime,
            centro_custo: centro.id,
            tributo_tipo: tributoTipo,
            valor: round(tributosTotais * peso),
          });
        });

        folha.push({
          data: data.toISOString().slice(0, 10),
          empresa: empresa.nome,
          unidade: empresa.unidade,
          uf: empresa.uf,
          regime: empresa.regime,
          centro_custo: centro.id,
          salarios: round(salarios),
          encargos_inss: round(encargosInss),
          encargos_fgts: round(encargosFgts),
          decimo_terceiro: round(decimoTerceiro),
          ferias: round(ferias),
          beneficios: round(beneficios),
        });

        financeiro.push({
          data: data.toISOString().slice(0, 10),
          empresa: empresa.nome,
          unidade: empresa.unidade,
          uf: empresa.uf,
          regime: empresa.regime,
          centro_custo: centro.id,
          entradas_op: round(entradasOp),
          saidas_op: round(saidasOp),
          outros_custos: round(outrosCustos),
          divida_total: round(dividaMensal / diasNoMes),
          juros_mensais: round(jurosMensal / diasNoMes),
          depreciacao: round(depreciacao / diasNoMes),
          amortizacao: round(amortizacao / diasNoMes),
        });
      });
    });
  });
});

const outputDir = path.join(process.cwd(), 'src', 'data');
ensureDir(outputDir);

const writeJson = (filename, data) => {
  const filePath = path.join(outputDir, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
};

writeJson('faturamento.json', faturamento);
writeJson('impostos.json', impostos);
writeJson('folha.json', folha);
writeJson('financeiro.json', financeiro);
writeJson('patrimonio.json', patrimonio);

console.log('Arquivos gerados em src/data');
