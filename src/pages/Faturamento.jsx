// src/pages/Faturamento.jsx
import { useState, useEffect } from 'react';
import { fetchTodos } from '../supabaseHelpers';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import '../styles/kpiCards.css';

const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v ?? 0);
const formatCurrencyShort = (v) => {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}k`;
  return `R$ ${v}`;
};
const formatData = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('pt-BR') : '—';
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export default function Faturamento() {
  const [loading, setLoading] = useState(true);
  const [notas, setNotas] = useState([]);
  const [filtradas, setFiltradas] = useState([]);
  const [grafico, setGrafico] = useState([]);
  const [filtroVendedor, setFiltroVendedor] = useState('Todos');
  const [filtroUF, setFiltroUF] = useState('Todos');
  const [filtroInicio, setFiltroInicio] = useState('');
  const [filtroFim, setFiltroFim] = useState('');
  const [pagina, setPagina] = useState(1);
  const POR_PAGINA = 20;

  useEffect(() => { carregarDados(); }, []);
  useEffect(() => { aplicarFiltros(); }, [notas, filtroVendedor, filtroUF, filtroInicio, filtroFim]);

  async function carregarDados() {
    setLoading(true);
    const data = await fetchTodos('notas_fiscais', 'numero_nf, data_emissao, cliente, uf, vendedor, valor_faturado, valor_lucro, valor_impostos, valor_frete, status_venda');
    const ativas = data.filter(n => n.status_venda === 'ativo');
    setNotas(ativas);
    setLoading(false);
  }

  function aplicarFiltros() {
    let resultado = [...notas];
    if (filtroVendedor !== 'Todos') resultado = resultado.filter(n => n.vendedor === filtroVendedor);
    if (filtroUF !== 'Todos') resultado = resultado.filter(n => n.uf === filtroUF);
    if (filtroInicio) resultado = resultado.filter(n => n.data_emissao >= filtroInicio);
    if (filtroFim) resultado = resultado.filter(n => n.data_emissao <= filtroFim);
    setFiltradas(resultado);
    setPagina(1);
    montarGrafico(resultado);
  }

  function montarGrafico(lista) {
    const porMes = {};
    lista.forEach(n => {
      if (!n.data_emissao) return;
      const d = new Date(n.data_emissao + 'T00:00:00');
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mes = `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`;
      if (!porMes[key]) porMes[key] = { mes, faturado: 0, lucro: 0, impostos: 0, sortKey: key };
      porMes[key].faturado += n.valor_faturado ?? 0;
      porMes[key].lucro += n.valor_lucro ?? 0;
      porMes[key].impostos += n.valor_impostos ?? 0;
    });
    setGrafico(Object.values(porMes).sort((a,b)=>a.sortKey.localeCompare(b.sortKey)).map(m => ({
      mes: m.mes, Faturado: Math.round(m.faturado), Lucro: Math.round(m.lucro), Impostos: Math.round(m.impostos)
    })));
  }

  function limparFiltros() {
    setFiltroVendedor('Todos');
    setFiltroUF('Todos');
    setFiltroInicio('');
    setFiltroFim('');
  }

  function exportarCSV() {
    const cabecalho = ['NF','Data','Cliente','UF','Vendedor','Faturado','Lucro','Impostos','Frete'];
    const linhas = filtradas.map(n => [
      n.numero_nf, n.data_emissao, `"${n.cliente}"`, n.uf, n.vendedor,
      n.valor_faturado, n.valor_lucro, n.valor_impostos, n.valor_frete
    ]);
    const csv = [cabecalho, ...linhas].map(l => l.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faturamento_${new Date().toISOString().slice(0,19)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const kpis = {
    totalFaturado: filtradas.reduce((s, n) => s + (n.valor_faturado ?? 0), 0),
    totalLucro: filtradas.reduce((s, n) => s + (n.valor_lucro ?? 0), 0),
    totalImpostos: filtradas.reduce((s, n) => s + (n.valor_impostos ?? 0), 0),
    totalFrete: filtradas.reduce((s, n) => s + (n.valor_frete ?? 0), 0),
  };
  const margem = kpis.totalFaturado ? (kpis.totalLucro / kpis.totalFaturado) * 100 : 0;
  const ticketMedio = filtradas.length ? kpis.totalFaturado / filtradas.length : 0;

  const vendedores = ['Todos', ...new Set(notas.map(n => n.vendedor).filter(Boolean))];
  const ufs = ['Todos', ...new Set(notas.map(n => n.uf).filter(Boolean))].sort();
  const totalPaginas = Math.ceil(filtradas.length / POR_PAGINA);
  const notasPagina = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  if (loading) return <div className="loading-page">Carregando faturamento...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Faturamento</h1>
        <p>Notas fiscais, valores e margens — {filtradas.length} NFs exibidas</p>
      </div>

      {/* Cards de KPI (mesmo estilo da Home) */}
      <div className="kpi-grid-modelo">
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Total Faturado</span><div className="kpi-icon">💰</div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.totalFaturado)}</div>
          <div className="kpi-footer">ticket médio: {formatCurrency(ticketMedio)}</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Lucro Total</span><div className="kpi-icon success">📈</div></div>
          <div className="kpi-value-modelo success">{formatCurrency(kpis.totalLucro)}</div>
          <div className="kpi-footer">margem: {margem.toFixed(1)}%</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Impostos</span><div className="kpi-icon destructive">🧾</div></div>
          <div className="kpi-value-modelo negative">{formatCurrency(kpis.totalImpostos)}</div>
          <div className="kpi-footer">{kpis.totalFaturado ? ((kpis.totalImpostos / kpis.totalFaturado)*100).toFixed(1) : 0}% do faturado</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Frete Total</span><div className="kpi-icon amber">🚚</div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.totalFrete)}</div>
          <div className="kpi-footer">{kpis.totalFaturado ? ((kpis.totalFrete / kpis.totalFaturado)*100).toFixed(1) : 0}% do faturado</div>
        </div>
      </div>

      {/* Gráfico */}
      <div className="card-grafico">
        <h3 className="card-grafico-titulo">📊 Faturamento, Lucro e Impostos por Mês</h3>
        <p className="card-grafico-sub">Valores filtrados pelos critérios abaixo</p>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={grafico} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#334155' }} />
            <YAxis tickFormatter={formatCurrencyShort} tick={{ fontSize: 11 }} width={70} />
            <Tooltip formatter={(v, name) => [`R$ ${v.toLocaleString('pt-BR')}`, name]} />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
            <Bar dataKey="Faturado" fill="#6366f1" radius={[4,4,0,0]} />
            <Bar dataKey="Lucro" fill="#22c55e" radius={[4,4,0,0]} />
            <Bar dataKey="Impostos" fill="#f59e0b" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Filtros */}
      <div className="card-filtros">
        <div className="filtros-titulo">🔍 Filtros</div>
        <div className="filtros-grid">
          <div className="filtro-grupo">
            <label className="filtro-label">Vendedor</label>
            <select className="filtro-select" value={filtroVendedor} onChange={e => setFiltroVendedor(e.target.value)}>
              {vendedores.map(v => <option key={v}>{v}</option>)}
            </select>
          </div>
          <div className="filtro-grupo">
            <label className="filtro-label">UF</label>
            <select className="filtro-select" value={filtroUF} onChange={e => setFiltroUF(e.target.value)}>
              {ufs.map(u => <option key={u}>{u}</option>)}
            </select>
          </div>
          <div className="filtro-grupo">
            <label className="filtro-label">Data início</label>
            <input type="date" className="filtro-select" value={filtroInicio} onChange={e => setFiltroInicio(e.target.value)} />
          </div>
          <div className="filtro-grupo">
            <label className="filtro-label">Data fim</label>
            <input type="date" className="filtro-select" value={filtroFim} onChange={e => setFiltroFim(e.target.value)} />
          </div>
          <div className="filtro-grupo-buttons">
            <button className="btn-limpar" onClick={limparFiltros}>Limpar</button>
            <button className="btn-exportar" onClick={exportarCSV}>⬇ CSV</button>
          </div>
        </div>
      </div>

      {/* Tabela de dados */}
      <div className="card-tabela">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>NF</th><th>Data</th><th>Cliente</th><th>UF</th><th>Vendedor</th>
                <th>Faturado</th><th>Lucro</th><th>Impostos</th><th>Frete</th>
              </tr>
            </thead>
            <tbody>
              {notasPagina.map(n => (
                <tr key={n.numero_nf}>
                  <td className="td-mono">{n.numero_nf}</td>
                  <td>{formatData(n.data_emissao)}</td>
                  <td className="td-cliente">{n.cliente}</td>
                  <td><span className="badge-uf">{n.uf}</span></td>
                  <td>{n.vendedor}</td>
                  <td className="td-valor">{formatCurrency(n.valor_faturado)}</td>
                  <td className="td-valor positive">{formatCurrency(n.valor_lucro)}</td>
                  <td className="td-valor warning">{formatCurrency(n.valor_impostos)}</td>
                  <td className="td-valor">{formatCurrency(n.valor_frete)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="paginacao">
          <span className="paginacao-info">{filtradas.length} registros — página {pagina} de {totalPaginas}</span>
          <div className="paginacao-btns">
            <button onClick={() => setPagina(p => Math.max(1, p-1))} disabled={pagina === 1}>←</button>
            {Array.from({ length: Math.min(5, totalPaginas) }, (_, i) => {
              let p = pagina <= 3 ? i+1 : pagina-2+i;
              if (p > totalPaginas) return null;
              return <button key={p} onClick={() => setPagina(p)} className={pagina === p ? 'ativo' : ''}>{p}</button>;
            })}
            <button onClick={() => setPagina(p => Math.min(totalPaginas, p+1))} disabled={pagina === totalPaginas}>→</button>
          </div>
        </div>
      </div>
    </div>
  );
}