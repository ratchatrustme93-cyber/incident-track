import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts'

const TYPE_LABELS = {
  attack: 'โจมตี', bomb: 'ระเบิด', shooting: 'ลอบยิง', arson: 'เผา', other: 'อื่นๆ'
}
const COLORS = ['#ef4444', '#f97316', '#eab308', '#a855f7', '#6b7280']
const TT = { background: '#fff', border: '1px solid #e2e8f0', fontSize: 12, color: '#374151', borderRadius: 8 }

export function TypePieChart({ byType }) {
  if (!byType?.length) return <Empty />
  const data = byType.map(t => ({ name: TYPE_LABELS[t.type] || t.type, value: t._count }))
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" outerRadius={70} dataKey="value"
          label={({ name, value }) => `${name} (${value})`} labelLine={false}
          style={{ fontSize: 11, fill: '#374151' }}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={TT} />
      </PieChart>
    </ResponsiveContainer>
  )
}

export function TimelineChart({ allWithDate }) {
  if (!allWithDate?.length) return <Empty />
  const byMonth = {}
  allWithDate.forEach(inc => {
    const d = new Date(inc.date)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    byMonth[key] = (byMonth[key] || 0) + 1
  })
  const data = Object.entries(byMonth).sort().map(([month, count]) => ({ month, count }))
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 10 }} />
        <YAxis tick={{ fill: '#64748b', fontSize: 10 }} />
        <Tooltip contentStyle={TT} />
        <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} name="เหตุการณ์" />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function HourlyChart({ allWithDate }) {
  if (!allWithDate?.length) return <Empty />
  const byHour = Array(24).fill(0)
  allWithDate.forEach(inc => { byHour[new Date(inc.date).getHours()]++ })
  const data = byHour.map((count, h) => ({ hour: `${h}:00`, count }))
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
        <XAxis dataKey="hour" tick={{ fill: '#64748b', fontSize: 9 }} interval={3} />
        <YAxis tick={{ fill: '#64748b', fontSize: 10 }} />
        <Tooltip contentStyle={TT} />
        <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="เหตุการณ์" />
      </BarChart>
    </ResponsiveContainer>
  )
}

function Empty() {
  return <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1', fontSize: 13 }}>ไม่มีข้อมูล</div>
}
