import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const formatValue = (value) => {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000)     return `R$ ${(value / 1_000).toFixed(0)}k`
  return `R$ ${value}`
}

// Encurta nomes longos de produtos para caber no gráfico
const encurtaNome = (nome, max = 30) =>
  nome.length > max ? nome.slice(0, max) + '…' : nome

const TopProductsChart = ({ data }) => {
  const dataFormatada = data.map(d => ({ ...d, name: encurtaNome(d.name) }))

  return (
    <div style={{
      width: '100%', height: 380, backgroundColor: 'white',
      borderRadius: '20px', padding: '20px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
    }}>
      <h3 style={{ fontSize: '1.1rem', marginBottom: '20px', color: '#0f2c3e', fontWeight: 600 }}>
        🏆 Top 5 Produtos (Receita)
      </h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart
          layout="vertical" data={dataFormatada}
          margin={{ left: 10, right: 20, top: 10, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" tickFormatter={formatValue} tick={{ fontSize: 11 }} />
          <YAxis
            type="category" dataKey="name"
            tick={{ fontSize: 11, fill: '#334155' }} width={160}
          />
          <Tooltip
            formatter={(value) => [`R$ ${value.toLocaleString('pt-BR')}`, 'Receita']}
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
          />
          <Bar dataKey="value" fill="#0a2540" radius={[0, 6, 6, 0]} barSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default TopProductsChart