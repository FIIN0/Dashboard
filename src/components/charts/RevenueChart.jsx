import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const formatCurrency = (value) => {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000)     return `R$ ${(value / 1_000).toFixed(0)}k`
  return `R$ ${value}`
}

const RevenueChart = ({ data, year, title = 'Evolução do Faturamento Bruto' }) => (
  <div style={{
    width: '100%', height: 400, backgroundColor: 'white',
    borderRadius: '20px', padding: '20px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.05)'
  }}>
    <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: '#0f2c3e', fontWeight: 600 }}>
      {title} — {year}
    </h3>
    <ResponsiveContainer width="100%" height="85%">
      <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#334155' }} />
        <YAxis
          tickFormatter={formatCurrency}
          tick={{ fontSize: 11 }}
          domain={[0, 'dataMax + 200000']}
          width={80}
        />
        <Tooltip
          formatter={(value, name) => [`R$ ${value.toLocaleString('pt-BR')}`, name]}
          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
        />
        <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
        <Line
          type="monotone" dataKey="net" stroke="#0a2540" strokeWidth={2.5}
          dot={{ r: 4, fill: '#0a2540' }} name="Faturamento Bruto"
        />
        <Line
          type="monotone" dataKey="goal" stroke="#f59e0b" strokeWidth={2}
          strokeDasharray="6 4" name="Meta Mensal" dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  </div>
)

export default RevenueChart