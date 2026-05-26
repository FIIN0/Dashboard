import { useState, useEffect, useMemo } from 'react';
import { fetchTodos } from '../supabaseHelpers';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell, ComposedChart, Area
} from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, Calendar, AlertCircle, PieChart as PieChartIcon, BarChart as BarChartIcon } from 'lucide-react';
import '../styles/kpiCards.css';

const formatCurrency = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v ?? 0);

const formatCurrencyShort = (v) => {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}k`;
  return `R$ ${v}`;
};

const formatPercent = (v) => `${(v ?? 0).toFixed(2)}%`;

// Cores para gráfico de pizza
const COLORS = ['#0a2540', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6'];

// ========== FUNÇÕES DE CÁLCULO ==========
/**
 * Calcula IRPJ (com regras trimestrais) e CSLL (alíquota fixa de 1,188% sobre faturamento mensal)
 * @param {number} receitaMensal - valor do faturamento no mês
 * @param {number} receitaTrimestreAnterior - soma dos meses anteriores no trimestre (para acumular)
 * @returns {object} { irpj, csll, adicionalIrpj, basePresumidaTotal }
 */
function calcularIrpjCsllMensal(receitaMensal, receitaTrimestreAnterior = 0) {
  const faturamentoTrimestre = receitaTrimestreAnterior + receitaMensal;
  const limiteTrimestre = 1_250_000;
  
  // Cálculo do IRPJ (mantém a lógica original)
  let basePresumidaIrpj = 0;
  let adicionalIrpj = 0;
  if (faturamentoTrimestre <= limiteTrimestre) {
    basePresumidaIrpj = faturamentoTrimestre * 0.08;
  } else {
    const parteNormal = limiteTrimestre * 0.08;
    const excedente = (faturamentoTrimestre - limiteTrimestre) * 0.088; // 8% + 10% = 8,8%
    basePresumidaIrpj = parteNormal + excedente;
  }
  
  let irpj = basePresumidaIrpj * 0.15; // 15% sobre base
  
  // Adicional de IRPJ (10% sobre o que exceder R$ 60.000 no trimestre)
  const excedenteBase = Math.max(0, basePresumidaIrpj - 60_000);
  adicionalIrpj = excedenteBase * 0.10;
  irpj += adicionalIrpj;
  
  // Cálculo da CSLL - NOVO: alíquota fixa de 1,188% sobre o faturamento MENSAL
  const csll = receitaMensal * 0.01188;
  
  return { irpj, csll, adicionalIrpj, basePresumidaTotal: basePresumidaIrpj };
}

/**
 * Calcula PIS e COFINS (cumulativo, direto sobre faturamento)
 */
function calcularPisCofins(receitaMensal) {
  return {
    pis: receitaMensal * 0.0065,
    cofins: receitaMensal * 0.03,
  };
}

/**
 * Agrega dados mensais a partir de notas fiscais, agrupando por mês/ano
 */
function agregarReceitasPorMes(notas) {
  const mapa = new Map();
  notas.forEach(n => {
    if (!n.data_emissao || n.status_venda !== 'ativo') return;
    const d = new Date(n.data_emissao);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const mesAno = `${d.toLocaleString('pt-BR', { month: 'short' })}/${d.getFullYear()}`;
    if (!mapa.has(key)) {
      mapa.set(key, { mesAno, receita: 0, mes: d.getMonth() + 1, ano: d.getFullYear(), key });
    }
    mapa.get(key).receita += n.valor_faturado ?? 0;
  });
  return Array.from(mapa.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(m => ({ ...m, receita: m.receita }));
}

/**
 * Para cada mês, calcula os impostos acumulando trimestralmente (somente para IRPJ)
 * CSLL é calculada mensalmente com alíquota fixa.
 */
function calcularTributosMensais(dadosMensais) {
  let trimestreCorrente = [];
  let acumuladoTrimestre = 0;
  const resultados = [];
  
  for (let i = 0; i < dadosMensais.length; i++) {
    const mes = dadosMensais[i];
    trimestreCorrente.push(mes);
    acumuladoTrimestre += mes.receita;
    
    // Se completou trimestre (3 meses) ou é último mês (para forçar cálculo)
    if (trimestreCorrente.length === 3 || i === dadosMensais.length - 1) {
      // Distribuir o IRPJ do trimestre proporcionalmente ao faturamento mensal
      for (const m of trimestreCorrente) {
        const proporcao = m.receita / acumuladoTrimestre;
        const { irpj, csll, adicionalIrpj } = calcularIrpjCsllMensal(m.receita, 0);
        const { pis, cofins } = calcularPisCofins(m.receita);
        // O IRPJ total do trimestre é calculado com base no acumulado, depois rateado
        // Vamos recalcular o IRPJ total do trimestre para ratear corretamente
        const { irpj: irpjTrimestre, adicionalIrpj: adicionalTrimestre } = calcularIrpjCsllMensal(acumuladoTrimestre, 0);
        const irpjMes = irpjTrimestre * proporcao;
        const adicionalMes = adicionalTrimestre * proporcao;
        // CSLL é calculada diretamente sobre faturamento mensal (já está em csll)
        resultados.push({
          ...m,
          receita: m.receita,
          irpj: irpjMes,
          csll: m.receita * 0.01188, // garante que seja exatamente 1,188%
          adicionalIrpj: adicionalMes,
          pis,
          cofins,
          totalImpostos: irpjMes + (m.receita * 0.01188) + pis + cofins,
        });
      }
      trimestreCorrente = [];
      acumuladoTrimestre = 0;
    }
  }
  return resultados;
}

export default function Fiscal() {
  const [loading, setLoading] = useState(true);
  const [notas, setNotas] = useState([]);
  const [dadosMensais, setDadosMensais] = useState([]);
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear());
  const [anosDisponiveis, setAnosDisponiveis] = useState([]);
  const [tipoGrafico, setTipoGrafico] = useState('bar'); // 'bar' ou 'line'

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    setLoading(true);
    const todasNotas = await fetchTodos('notas_fiscais', 
      'data_emissao, valor_faturado, status_venda'
    );
    const ativas = todasNotas.filter(n => n.status_venda === 'ativo');
    setNotas(ativas);
    
    // Extrair anos disponíveis
    const anos = new Set(ativas.map(n => new Date(n.data_emissao).getFullYear()));
    setAnosDisponiveis(Array.from(anos).sort());
    if (anos.has(new Date().getFullYear())) {
      setAnoSelecionado(new Date().getFullYear());
    } else if (anos.size) {
      setAnoSelecionado(Math.max(...anos));
    }
    setLoading(false);
  }

  // Dados filtrados por ano
  const dadosFiltrados = useMemo(() => {
    const notasAno = notas.filter(n => new Date(n.data_emissao).getFullYear() === anoSelecionado);
    const agregados = agregarReceitasPorMes(notasAno);
    return calcularTributosMensais(agregados);
  }, [notas, anoSelecionado]);

  // KPIs gerais
  const kpis = useMemo(() => {
    if (!dadosFiltrados.length) return {};
    const totalFaturamento = dadosFiltrados.reduce((s, m) => s + m.receita, 0);
    const totalImpostos = dadosFiltrados.reduce((s, m) => s + m.totalImpostos, 0);
    const totalIrpj = dadosFiltrados.reduce((s, m) => s + m.irpj, 0);
    const totalCsll = dadosFiltrados.reduce((s, m) => s + m.csll, 0);
    const totalPis = dadosFiltrados.reduce((s, m) => s + m.pis, 0);
    const totalCofins = dadosFiltrados.reduce((s, m) => s + m.cofins, 0);
    const cargaMedia = (totalImpostos / totalFaturamento) * 100;
    
    // Comparação com mês anterior (último mês vs penúltimo)
    const ultimo = dadosFiltrados[dadosFiltrados.length - 1];
    const penultimo = dadosFiltrados[dadosFiltrados.length - 2];
    let variacaoMensal = null;
    if (ultimo && penultimo) {
      variacaoMensal = ((ultimo.totalImpostos - penultimo.totalImpostos) / penultimo.totalImpostos) * 100;
    }
    return {
      totalFaturamento,
      totalImpostos,
      totalIrpj,
      totalCsll,
      totalPis,
      totalCofins,
      cargaMedia,
      variacaoMensal,
      ultimoMes: ultimo?.mesAno,
      ultimoValor: ultimo?.totalImpostos,
    };
  }, [dadosFiltrados]);

  // Dados para gráfico de pizza (composição do último mês)
  const ultimoMesData = dadosFiltrados[dadosFiltrados.length - 1];
  const composicaoImpostos = ultimoMesData ? [
    { name: 'IRPJ', value: ultimoMesData.irpj, color: COLORS[0] },
    { name: 'CSLL', value: ultimoMesData.csll, color: COLORS[1] },
    { name: 'PIS', value: ultimoMesData.pis, color: COLORS[2] },
    { name: 'COFINS', value: ultimoMesData.cofins, color: COLORS[3] },
  ].filter(i => i.value > 0) : [];

  // Dados para gráfico de evolução da alíquota efetiva
  const aliquotaEfetivaData = dadosFiltrados.map(m => ({
    mes: m.mesAno,
    aliquota: (m.totalImpostos / m.receita) * 100,
  }));

  if (loading) return <div className="loading-page">Carregando dados fiscais...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Fiscal</h1>
        <p>Análise de impostos - Lucro Presumido (CSLL fixa 1,188%)</p>
      </div>

      {/* Seletor de ano */}
      <div className="filtro-ano" style={{ marginBottom: 24 }}>
        <label className="filtro-label" style={{ marginRight: 12 }}>Ano:</label>
        <select className="filtro-select" value={anoSelecionado} onChange={e => setAnoSelecionado(Number(e.target.value))}>
          {anosDisponiveis.map(ano => <option key={ano} value={ano}>{ano}</option>)}
        </select>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid-modelo">
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Faturamento Bruto</span><div className="kpi-icon"><DollarSign size={14} /></div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.totalFaturamento)}</div>
          <div className="kpi-footer">ano {anoSelecionado}</div>
        </div>
        <div className="kpi-card-modelo highlight">
          <div className="kpi-header"><span className="kpi-label">Total de Impostos</span><div className="kpi-icon success">🧾</div></div>
          <div className="kpi-value-modelo success">{formatCurrency(kpis.totalImpostos)}</div>
          <div className="kpi-footer">
            {kpis.variacaoMensal !== null && (
              <span className={kpis.variacaoMensal >= 0 ? 'trend-up' : 'trend-down'}>
                {kpis.variacaoMensal >= 0 ? '▲' : '▼'} {Math.abs(kpis.variacaoMensal).toFixed(1)}% vs mês anterior
              </span>
            )}
          </div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Carga Tributária Média</span><div className="kpi-icon">⚖️</div></div>
          <div className="kpi-value-modelo">{formatPercent(kpis.cargaMedia)}</div>
          <div className="kpi-footer">do faturamento</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">IRPJ + CSLL (ano)</span><div className="kpi-icon purple">📊</div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.totalIrpj + kpis.totalCsll)}</div>
          <div className="kpi-footer">IRPJ: {formatCurrency(kpis.totalIrpj)} | CSLL: {formatCurrency(kpis.totalCsll)}</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">PIS + COFINS (ano)</span><div className="kpi-icon amber">💰</div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.totalPis + kpis.totalCofins)}</div>
          <div className="kpi-footer">PIS: {formatCurrency(kpis.totalPis)} | COFINS: {formatCurrency(kpis.totalCofins)}</div>
        </div>
      </div>

      {/* Gráfico principal: Faturamento vs Impostos Mensais */}
      <div className="card-grafico" style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <div className="card-grafico-titulo">📊 Faturamento vs Impostos Mensais</div>
            <div className="card-grafico-sub">Comparação direta entre receita bruta e impostos totais (PIS+COFINS+IRPJ+CSLL)</div>
          </div>
          <div className="filtro-grupo" style={{ flexDirection: 'row', gap: 8 }}>
            <button className={`btn-tipo-grafico ${tipoGrafico === 'bar' ? 'ativo' : ''}`} onClick={() => setTipoGrafico('bar')}>Barras</button>
            <button className={`btn-tipo-grafico ${tipoGrafico === 'line' ? 'ativo' : ''}`} onClick={() => setTipoGrafico('line')}>Linhas</button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={350}>
          {tipoGrafico === 'bar' ? (
            <BarChart data={dadosFiltrados}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="mesAno" />
              <YAxis yAxisId="left" tickFormatter={formatCurrencyShort} />
              <YAxis yAxisId="right" orientation="right" tickFormatter={formatCurrencyShort} />
              <Tooltip formatter={(value) => formatCurrency(value)} />
              <Legend />
              <Bar yAxisId="left" dataKey="receita" name="Faturamento" fill="#0a2540" radius={[4,4,0,0]} />
              <Bar yAxisId="right" dataKey="totalImpostos" name="Total de Impostos" fill="#f59e0b" radius={[4,4,0,0]} />
            </BarChart>
          ) : (
            <LineChart data={dadosFiltrados}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="mesAno" />
              <YAxis tickFormatter={formatCurrencyShort} />
              <Tooltip formatter={(value) => formatCurrency(value)} />
              <Legend />
              <Line type="monotone" dataKey="receita" name="Faturamento" stroke="#0a2540" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="totalImpostos" name="Total de Impostos" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Layout 2 colunas: Composição impostos + Evolução da alíquota */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 32 }}>
        {/* Gráfico de pizza - composição do último mês */}
        <div className="card-grafico">
          <div className="card-grafico-titulo">🥧 Composição dos Impostos - {ultimoMesData?.mesAno}</div>
          {composicaoImpostos.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={composicaoImpostos}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                >
                  {composicaoImpostos.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatCurrency(value)} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="card-grafico-sub" style={{ textAlign: 'center', padding: 40 }}>Nenhum dado disponível</div>
          )}
          <div className="card-grafico-sub" style={{ textAlign: 'center', marginTop: 12 }}>
            Total de impostos no mês: {formatCurrency(ultimoMesData?.totalImpostos)}
          </div>
        </div>

        {/* Evolução da alíquota efetiva */}
        <div className="card-grafico">
          <div className="card-grafico-titulo">📉 Evolução da Alíquota Efetiva Total</div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={aliquotaEfetivaData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={(v) => `${v}%`} domain={[0, 'auto']} />
              <Tooltip formatter={(value) => `${value.toFixed(2)}%`} />
              <Legend />
              <Line type="monotone" dataKey="aliquota" name="Carga Tributária %" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
              <Area type="monotone" dataKey="aliquota" fill="#fef3c7" stroke="none" />
            </LineChart>
          </ResponsiveContainer>
          <div className="card-grafico-sub" style={{ textAlign: 'center', marginTop: 12 }}>
            Média do período: {formatPercent(kpis.cargaMedia)}
          </div>
        </div>
      </div>

      {/* Detalhamento mensal (tabela) */}
      <div className="card-tabela">
        <div className="card-grafico-titulo" style={{ marginBottom: 16 }}>📅 Detalhamento Mensal dos Impostos</div>
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês/Ano</th><th>Faturamento</th><th>IRPJ</th><th>CSLL</th><th>PIS</th><th>COFINS</th><th>Total Impostos</th><th>Carga %</th>
              </tr>
            </thead>
            <tbody>
              {dadosFiltrados.map(m => (
                <tr key={m.mesAno}>
                  <td>{m.mesAno}</td>
                  <td className="td-valor">{formatCurrency(m.receita)}</td>
                  <td className="td-valor">{formatCurrency(m.irpj)}</td>
                  <td className="td-valor">{formatCurrency(m.csll)}</td>
                  <td className="td-valor">{formatCurrency(m.pis)}</td>
                  <td className="td-valor">{formatCurrency(m.cofins)}</td>
                  <td className="td-valor positive">{formatCurrency(m.totalImpostos)}</td>
                  <td className="td-valor">{formatPercent((m.totalImpostos / m.receita) * 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {dadosFiltrados.length === 0 && (
          <div className="card-grafico-sub" style={{ textAlign: 'center', padding: 40 }}>Nenhum dado para o ano selecionado</div>
        )}
      </div>

      {/* Rodapé com observações */}
      <div style={{ marginTop: 24, background: '#fef9e6', padding: 16, borderRadius: 16, borderLeft: '4px solid #f59e0b' }}>
        <h4 style={{ margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: 8 }}><AlertCircle size={16} /> Metodologia de Cálculo</h4>
        <p style={{ fontSize: '0.85rem', margin: 0 }}>
          Os impostos são apurados conforme regras do Lucro Presumido para empresa gráfica:
          <br/>• <strong>PIS/COFINS:</strong> 0,65% e 3% direto sobre faturamento mensal.
          <br/>• <strong>CSLL:</strong> Alíquota fixa de 1,188% sobre o faturamento mensal.
          <br/>• <strong>IRPJ:</strong> Presunção majorada (10% adicional) sobre excedente de R$ 1.250.000/trimestre. Base de presunção: 8% para parcela dentro do limite, 8,8% para excedente. Alíquota 15% + adicional 10% sobre base {'>'} R$ 60.000/trimestre.
          <br/>Valores calculados automaticamente a partir das notas fiscais com status 'ativo'.
        </p>
      </div>
    </div>
  );
}