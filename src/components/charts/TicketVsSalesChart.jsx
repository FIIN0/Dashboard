import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const formatCurrency = (value) => {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000)     return `R$ ${(value / 1_000).toFixed(0)}k`
  return `R$ ${value}`
}

const TicketVsSalesChart = ({ data }) => (
  <div style={{
    width: '100%', height: 380, backgroundColor: 'white',
    borderRadius: '20px', padding: '20px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
  }}>
    <h3 style={{ fontSize: '1.1rem', marginBottom: '20px', color: '#0f2c3e', fontWeight: 600 }}>
      🎫 Ticket Médio vs. Número de Vendas
    </h3>
    <ResponsiveContainer width="100%" height="85%">
      <ComposedChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#334155' }} />
        <YAxis
          yAxisId="left" orientation="left"
          tickFormatter={formatCurrency}
          domain={[0, 'dataMax + 1000']}
          tick={{ fontSize: 11 }} width={80}
        />
        <YAxis
          yAxisId="right" orientation="right"
          domain={[0, 'dataMax + 20']}
          tick={{ fontSize: 11 }} width={40}
        />
        <Tooltip
          formatter={(value, name) =>
            name === 'Ticket Médio (R$)'
              ? [`R$ ${value.toLocaleString('pt-BR')}`, name]
              : [`${value} vendas`, name]
          }
          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
        />
        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
        <Bar
          yAxisId="left" dataKey="avgTicket" fill="#f59e0b"
          name="Ticket Médio (R$)" barSize={30} radius={[4, 4, 0, 0]}
        />
        <Line
          yAxisId="right" type="monotone" dataKey="salesCount"
          stroke="#0a2540" strokeWidth={2}
          name="Vendas (quantidade)" dot={{ r: 4 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  </div>
)

export default TicketVsSalesChart