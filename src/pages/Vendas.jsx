import { useState, useEffect } from 'react';
import { fetchTodos } from '../supabaseHelpers';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, Legend
} from 'recharts';
import '../styles/kpiCards.css';

const formatCurrency = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v ?? 0);

const formatCurrencyShort = (v) => {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}k`;
  return `R$ ${v}`;
};

const CORES = ['#6366f1','#22c55e','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#ec4899','#84cc16','#f97316','#14b8a6'];

export default function Vendas() {
  const [loading, setLoading] = useState(true);
  const [vendedores, setVendedores] = useState([]);
  const [canais, setCanais] = useState([]);
  const [topUFs, setTopUFs] = useState([]);
  const [topItens, setTopItens] = useState([]);
  const [kpis, setKpis] = useState({});
  const [abaAtiva, setAbaAtiva] = useState('vendedores');

  useEffect(() => { carregarDados(); }, []);

  async function carregarDados() {
    setLoading(true);
    try {
      const notas = await fetchTodos('notas_fiscais',
        'numero_nf, vendedor, canal_aquisicao, uf, valor_faturado, valor_lucro, status_venda'
      );
      const ativas = notas.filter(n => n.status_venda === 'ativo');
      const totalFaturado = ativas.reduce((s, n) => s + (n.valor_faturado ?? 0), 0);

      const mapVend = new Map();
      ativas.forEach(n => {
        const v = n.vendedor || 'Sem vendedor';
        if (!mapVend.has(v)) mapVend.set(v, { nome: v, faturado: 0, lucro: 0, nfs: 0 });
        const entry = mapVend.get(v);
        entry.faturado += n.valor_faturado ?? 0;
        entry.lucro += n.valor_lucro ?? 0;
        entry.nfs += 1;
      });
      const rankVend = Array.from(mapVend.values()).sort((a,b) => b.faturado - a.faturado);
      setVendedores(rankVend);

      const mapCanal = new Map();
      ativas.forEach(n => {
        const c = n.canal_aquisicao || 'Não informado';
        mapCanal.set(c, (mapCanal.get(c) || 0) + (n.valor_faturado ?? 0));
      });
      setCanais(Array.from(mapCanal.entries()).map(([nome, valor]) => ({ nome, valor })).sort((a,b) => b.valor - a.valor));

      const mapUF = new Map();
      ativas.forEach(n => {
        const u = n.uf || 'N/A';
        mapUF.set(u, (mapUF.get(u) || 0) + (n.valor_faturado ?? 0));
      });
      const sortedUFs = Array.from(mapUF.entries()).map(([uf, valor]) => ({ uf, valor })).sort((a,b) => b.valor - a.valor);
      setTopUFs(sortedUFs);

      const numNfs = ativas.map(n => n.numero_nf);
      let itensFiltrados = [];
      if (numNfs.length) {
        const itens = await fetchTodos('itens_nf', 'nome_item, quantidade, valor_item, numero_nf');
        itensFiltrados = itens.filter(i => numNfs.includes(i.numero_nf));
      }
      const mapItens = new Map();
      itensFiltrados.forEach(i => {
        const nome = i.nome_item || 'Sem nome';
        if (!mapItens.has(nome)) mapItens.set(nome, { nome, qtd: 0, receita: 0 });
        const entry = mapItens.get(nome);
        entry.qtd += i.quantidade ?? 0;
        entry.receita += i.valor_item ?? 0;
      });
      const top10Itens = Array.from(mapItens.values()).sort((a,b) => b.receita - a.receita).slice(0,10);
      setTopItens(top10Itens.map(i => ({ ...i, nomeShort: i.nome.length > 28 ? i.nome.slice(0,28)+'…' : i.nome })));

      setKpis({
        totalNFs: ativas.length,
        totalFaturado,
        topVendedor: rankVend[0]?.nome ?? '—',
        topVendedorVal: rankVend[0]?.faturado ?? 0,
        totalCanais: mapCanal.size,
        topUF: sortedUFs[0]?.uf ?? '—',
        topUFVal: sortedUFs[0]?.valor ?? 0,
      });
    } catch (error) {
      console.error('Erro ao carregar vendas:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="loading-page">Carregando vendas...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Vendas</h1>
        <p>Desempenho por vendedor, canal, produto e região</p>
      </div>

      <div className="kpi-grid-modelo">
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Top Vendedor</span><div className="kpi-icon">🏆</div></div>
          <div className="kpi-value-modelo" style={{ fontSize: '1.2rem' }}>{kpis.topVendedor}</div>
          <div className="kpi-footer">{formatCurrency(kpis.topVendedorVal)}</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Total de NFs</span><div className="kpi-icon">📄</div></div>
          <div className="kpi-value-modelo">{kpis.totalNFs?.toLocaleString('pt-BR')}</div>
          <div className="kpi-footer">notas ativas</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Top UF</span><div className="kpi-icon">📍</div></div>
          <div className="kpi-value-modelo" style={{ fontSize: '1.8rem' }}>{kpis.topUF}</div>
          <div className="kpi-footer">{formatCurrency(kpis.topUFVal)}</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Canais Ativos</span><div className="kpi-icon">📡</div></div>
          <div className="kpi-value-modelo">{kpis.totalCanais}</div>
          <div className="kpi-footer">canais de aquisição</div>
        </div>
      </div>

      <div className="abas">
        {[
          { key: 'vendedores', label: '👤 Vendedores' },
          { key: 'canais', label: '📡 Canais' },
          { key: 'ufs', label: '📍 Por Estado' },
          { key: 'produtos', label: '📦 Top Produtos' },
        ].map(a => (
          <button key={a.key} className={`aba-btn ${abaAtiva === a.key ? 'ativa' : ''}`} onClick={() => setAbaAtiva(a.key)}>
            {a.label}
          </button>
        ))}
      </div>

      {abaAtiva === 'vendedores' && (
        <div className="card-grafico">
          <div className="card-grafico-titulo">Faturamento por Vendedor</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <ResponsiveContainer width="100%" height={340}>
              <BarChart layout="vertical" data={vendedores.map(v => ({ nome: v.nome.length > 12 ? v.nome.slice(0,12)+'…' : v.nome, Faturado: Math.round(v.faturado), Lucro: Math.round(v.lucro) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tickFormatter={formatCurrencyShort} />
                <YAxis type="category" dataKey="nome" width={100} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="Faturado" fill="#6366f1" radius={[0,4,4,0]} barSize={14} />
                <Bar dataKey="Lucro" fill="#22c55e" radius={[0,4,4,0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
            <div className="card-tabela">
              <table className="tabela">
                <thead><tr><th>Vendedor</th><th>NFs</th><th>Faturado</th><th>Lucro</th><th>Margem</th></tr></thead>
                <tbody>
                  {vendedores.map((v, i) => (
                    <tr key={v.nome}>
                      <td><span className="rank-badge" style={{ background: CORES[i % CORES.length] }}>{i+1}</span> {v.nome}</td>
                      <td>{v.nfs}</td>
                      <td className="td-valor">{formatCurrency(v.faturado)}</td>
                      <td className="td-valor positive">{formatCurrency(v.lucro)}</td>
                      <td>{v.faturado > 0 ? ((v.lucro / v.faturado)*100).toFixed(1) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {abaAtiva === 'canais' && (
        <div className="card-grafico">
          <div className="card-grafico-titulo">Faturamento por Canal de Aquisição</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <ResponsiveContainer width="100%" height={340}>
              <BarChart layout="vertical" data={canais.map(c => ({ nome: c.nome.length > 18 ? c.nome.slice(0,18)+'…' : c.nome, Valor: Math.round(c.valor) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tickFormatter={formatCurrencyShort} />
                <YAxis type="category" dataKey="nome" width={130} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="Valor" radius={[0,4,4,0]} barSize={18}>
                  {canais.map((_, i) => <Cell key={i} fill={CORES[i % CORES.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="card-tabela">
              <table className="tabela">
                <thead><tr><th>Canal</th><th>Faturado</th><th>% Total</th></tr></thead>
                <tbody>
                  {canais.map((c, i) => (
                    <tr key={c.nome}>
                      <td><span className="rank-badge" style={{ background: CORES[i % CORES.length] }}>{i+1}</span> {c.nome}</td>
                      <td className="td-valor">{formatCurrency(c.valor)}</td>
                      <td>{kpis.totalFaturado > 0 ? ((c.valor / kpis.totalFaturado)*100).toFixed(1) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {abaAtiva === 'ufs' && (
        <div className="card-grafico">
          <div className="card-grafico-titulo">Faturamento por Estado (Top 10)</div>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={topUFs.slice(0,10).map(u => ({ uf: u.uf, Faturado: Math.round(u.valor) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="uf" />
              <YAxis tickFormatter={formatCurrencyShort} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Bar dataKey="Faturado" fill="#0a2540" radius={[4,4,0,0]} barSize={36} />
            </BarChart>
          </ResponsiveContainer>
          <div className="card-tabela" style={{ marginTop: 20 }}>
            <table className="tabela">
              <thead><tr><th>Estado</th><th>Faturamento</th><th>% Total</th></tr></thead>
              <tbody>
                {topUFs.map((estado, i) => (
                  <tr key={estado.uf}>
                    <td><span className="rank-badge" style={{ background: CORES[i % CORES.length] }}>{i+1}</span> {estado.uf}</td>
                    <td className="td-valor">{formatCurrency(estado.valor)}</td>
                    <td>{kpis.totalFaturado > 0 ? ((estado.valor / kpis.totalFaturado)*100).toFixed(1) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {abaAtiva === 'produtos' && (
        <div className="card-grafico">
          <div className="card-grafico-titulo">Top 10 Produtos por Receita</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <ResponsiveContainer width="100%" height={360}>
              <BarChart layout="vertical" data={topItens.map(i => ({ nome: i.nomeShort, Receita: Math.round(i.receita) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tickFormatter={formatCurrencyShort} />
                <YAxis type="category" dataKey="nome" width={170} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Bar dataKey="Receita" fill="#6366f1" radius={[0,4,4,0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
            <div className="card-tabela">
              <table className="tabela">
                <thead><tr><th>#</th><th>Produto</th><th>Qtd</th><th>Receita</th></tr></thead>
                <tbody>
                  {topItens.map((item, i) => (
                    <tr key={item.nome}>
                      <td><span className="rank-badge" style={{ background: CORES[i % CORES.length] }}>{i+1}</span></td>
                      <td style={{ fontSize: '12px' }}>{item.nomeShort}</td>
                      <td>{item.qtd.toLocaleString('pt-BR')}</td>
                      <td className="td-valor">{formatCurrency(item.receita)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}