// src/pages/Home.jsx (versão corrigida, com fallback para fetch normal)
import { useState, useEffect } from 'react';
import { DollarSign, FileX, TrendingUp, Target, Users, ShoppingCart, ArrowUp, ArrowDown, Zap } from 'lucide-react';
import { supabase } from '../supabase';
import { fetchTodos } from '../supabaseHelpers';
import RevenueChart from '../components/charts/RevenueChart';
import TopProductsChart from '../components/charts/TopProductsChart';
import TicketVsSalesChart from '../components/charts/TicketVsSalesChart';
import '../styles/kpiCards.css';

const Home = () => {
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState({
    gross: 0, cancellations: 0, net: 0, totalOrders: 0,
    cancelledCount: 0, uniqueClients: 0, avgTicket: 0, marginPct: 0, previousNet: 0,
  });
  const [revenueData, setRevenueData] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [ticketSalesData, setTicketSalesData] = useState([]);

  const formatCurrency = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  const getMonthlyGoal = (monthNumber) => (monthNumber === 12 || monthNumber === 1) ? 6000000 : 3000000;

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      // Tenta usar fetchTodos, se falhar usa select direto
      let notas;
      try {
        notas = await fetchTodos('notas_fiscais', '*');
      } catch (err) {
        console.warn('fetchTodos falhou, usando select direto', err);
        const { data } = await supabase.from('notas_fiscais').select('*');
        notas = data || [];
      }
      if (!notas.length) {
        setLoading(false);
        return;
      }

      const ativas = notas.filter(n => n.status_venda === 'ativo');
      const canceladas = notas.filter(n => n.status_venda === 'cancelado');

      // Cálculos dos KPIs (faturamento bruto e líquido)
      const gross = ativas.reduce((s, n) => s + (n.valor_faturado || 0), 0);
      const cancellations = canceladas.reduce((s, n) => s + (n.valor_faturado || 0), 0);
      const net = ativas.reduce((s, n) => s + (n.valor_faturado - (n.valor_impostos||0) - (n.valor_frete||0)), 0);
      const totalOrders = ativas.length;
      const uniqueClients = new Set(ativas.map(n => n.cliente)).size;
      const avgTicket = totalOrders > 0 ? net / totalOrders : 0;
      const totalLucro = ativas.reduce((s, n) => s + (n.valor_lucro || 0), 0);
      const marginPct = gross > 0 ? (totalLucro / gross) * 100 : 0;

      // Mês anterior para tendência
      const dates = ativas.map(n => new Date(n.data_emissao)).sort((a,b)=>b-a);
      const currentDate = dates[0];
      let previousNet = 0;
      if (currentDate) {
        const prevDate = new Date(currentDate);
        prevDate.setMonth(prevDate.getMonth() - 1);
        const prevStart = new Date(prevDate.getFullYear(), prevDate.getMonth(), 1);
        const prevEnd = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0);
        const vendasPrev = ativas.filter(n => {
          const d = new Date(n.data_emissao);
          return d >= prevStart && d <= prevEnd;
        });
        previousNet = vendasPrev.reduce((s, n) => s + (n.valor_faturado - (n.valor_impostos||0) - (n.valor_frete||0)), 0);
      }

      setKpis({
        gross, cancellations, net, totalOrders,
        cancelledCount: canceladas.length,
        uniqueClients, avgTicket, marginPct, previousNet,
      });

      // Gráfico de faturamento bruto mensal
      const monthlyGross = new Map();
      ativas.forEach(n => {
        const d = new Date(n.data_emissao);
        const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
        const monthName = d.toLocaleString('pt-BR', { month: 'short' });
        if (!monthlyGross.has(key)) monthlyGross.set(key, { month: monthName, value: 0, monthNumber: d.getMonth()+1, sortKey: key });
        monthlyGross.get(key).value += n.valor_faturado || 0;
      });
      const sortedGross = Array.from(monthlyGross.values()).sort((a,b) => a.sortKey.localeCompare(b.sortKey));
      setRevenueData(sortedGross.map(m => ({ month: m.month, net: m.value, goal: getMonthlyGoal(m.monthNumber) })));

      // Ticket médio vs vendas (líquido)
      const monthlyNet = new Map();
      ativas.forEach(n => {
        const d = new Date(n.data_emissao);
        const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
        const monthName = d.toLocaleString('pt-BR', { month: 'short' });
        const valorLiq = n.valor_faturado - (n.valor_impostos||0) - (n.valor_frete||0);
        if (!monthlyNet.has(key)) monthlyNet.set(key, { month: monthName, totalLiq: 0, count: 0, sortKey: key });
        const entry = monthlyNet.get(key);
        entry.totalLiq += valorLiq;
        entry.count += 1;
      });
      const sortedNet = Array.from(monthlyNet.values()).sort((a,b) => a.sortKey.localeCompare(b.sortKey));
      setTicketSalesData(sortedNet.map(m => ({ month: m.month, avgTicket: m.count ? m.totalLiq / m.count : 0, salesCount: m.count })));

      // Top 5 produtos (itens_nf)
      const numNfs = ativas.map(n => n.numero_nf);
      if (numNfs.length) {
        let itens = [];
        try {
          itens = await fetchTodos('itens_nf', 'nome_item, valor_item, numero_nf');
        } catch (err) {
          const { data } = await supabase.from('itens_nf').select('nome_item, valor_item, numero_nf');
          itens = data || [];
        }
        const itensFiltrados = itens.filter(i => numNfs.includes(i.numero_nf));
        const prodMap = new Map();
        itensFiltrados.forEach(item => {
          const nome = item.nome_item || 'Sem nome';
          prodMap.set(nome, (prodMap.get(nome) || 0) + (item.valor_item || 0));
        });
        const top5 = Array.from(prodMap.entries()).map(([name,value]) => ({ name, value })).sort((a,b)=>b.value-a.value).slice(0,5);
        setTopProducts(top5.length ? top5 : [{ name: 'Nenhum produto', value: 0 }]);
      } else {
        setTopProducts([{ name: 'Nenhum produto', value: 0 }]);
      }

      setLoading(false);
    };
    fetchData();
  }, []);

  const cancelRate = kpis.gross > 0 ? (kpis.cancellations / kpis.gross) * 100 : 0;
  const lastMonth = revenueData.length > 0 ? revenueData[revenueData.length-1] : null;
  const currentGoal = lastMonth ? lastMonth.goal : 3000000;
  const goalProgress = currentGoal > 0 ? Math.min((kpis.net / currentGoal) * 100, 100) : 0;
  const isGoalAchieved = goalProgress >= 100;
  const growthPct = kpis.previousNet > 0 ? ((kpis.net - kpis.previousNet) / kpis.previousNet) * 100 : 0;
  const hasGrowth = kpis.previousNet > 0;

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
  const currentDay = now.getDate();
  const dailyAvg = currentDay > 0 ? kpis.net / currentDay : 0;
  const projection = dailyAvg * daysInMonth;
  const remainingDays = daysInMonth - currentDay;
  const isCurrentMonth = true;

  if (loading) return <div className="loading-page">Carregando dados...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>Home</h1>
        <p>Visão geral do negócio</p>
      </div>

      <div className="kpi-grid-modelo">
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Receita Bruta</span><div className="kpi-icon"><DollarSign size={14} /></div></div>
          <div className="kpi-value-modelo">{formatCurrency(kpis.gross)}</div>
          <div className="kpi-footer">{kpis.totalOrders + kpis.cancelledCount} lançamento(s)</div>
        </div>
        <div className="kpi-card-modelo">
          <div className="kpi-header"><span className="kpi-label">Cancelamentos</span><div className="kpi-icon destructive"><FileX size={14} /></div></div>
          <div className="kpi-value-modelo negative">{formatCurrency(kpis.cancellations)}</div>
          <div className="kpi-footer">{kpis.cancelledCount} cancelado(s) • {cancelRate.toFixed(1)}%</div>
        </div>
        <div className="kpi-card-modelo highlight">
          <div className="kpi-header"><span className="kpi-label">Receita Líquida</span><div className="kpi-icon success"><TrendingUp size={14} /></div></div>
          <div className="kpi-value-modelo success">{formatCurrency(kpis.net)}</div>
          {hasGrowth && <div className={`kpi-trend ${growthPct >= 0 ? 'positive' : 'negative'}`}>{growthPct >= 0 ? <ArrowUp size={10} /> : <ArrowDown size={10} />}{Math.abs(growthPct).toFixed(1)}% vs mês anterior</div>}
        </div>
        {isCurrentMonth && <div className="kpi-card-modelo"><div className="kpi-header"><span className="kpi-label">Projeção</span><div className="kpi-icon purple"><Zap size={14} /></div></div><div className="kpi-value-modelo">{formatCurrency(projection)}</div><div className="kpi-footer">{formatCurrency(dailyAvg)}/dia • {remainingDays} dia(s) restante(s)</div></div>}
        <div className="kpi-card-modelo"><div className="kpi-header"><span className="kpi-label">Ticket Médio</span><div className="kpi-icon amber"><ShoppingCart size={14} /></div></div><div className="kpi-value-modelo">{formatCurrency(kpis.avgTicket)}</div><div className="kpi-footer">{kpis.totalOrders} pedidos ativos</div></div>
        <div className="kpi-card-modelo"><div className="kpi-header"><span className="kpi-label">Clientes</span><div className="kpi-icon blue"><Users size={14} /></div></div><div className="kpi-value-modelo">{kpis.uniqueClients}</div><div className="kpi-footer">clientes únicos</div></div>
        <div className="kpi-card-modelo"><div className="kpi-header"><span className="kpi-label">Margem Bruta</span><div className="kpi-icon success"><TrendingUp size={14} /></div></div><div className="kpi-value-modelo">{kpis.marginPct.toFixed(1)}%</div><div className="kpi-footer">sobre receita bruta</div></div>
        <div className={`kpi-card-modelo ${isGoalAchieved ? 'achieved' : ''}`}>
          <div className="kpi-header"><span className="kpi-label">Meta do Mês</span><div className={`kpi-icon ${isGoalAchieved ? 'success' : 'muted'}`}><Target size={14} /></div></div>
          {currentGoal > 0 ? (<><div className="kpi-value-modelo">{goalProgress.toFixed(1)}%</div><div className="progress-bar"><div className="progress-fill" style={{ width: `${goalProgress}%` }}></div></div><div className="kpi-footer">{isGoalAchieved ? '🎉 Meta atingida!' : `Faltam ${formatCurrency(currentGoal - kpis.net)}`}</div></>) : <div className="kpi-footer">Sem meta</div>}
        </div>
      </div>

      <div style={{ marginTop: '48px' }}>
        <div style={{ marginBottom: '32px' }}>
          <RevenueChart data={revenueData} year="Todos os períodos" title="Evolução do Faturamento Bruto" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '28px' }}>
          <TopProductsChart data={topProducts} />
          <TicketVsSalesChart data={ticketSalesData} />
        </div>
      </div>
    </div>
  );
};

export default Home;