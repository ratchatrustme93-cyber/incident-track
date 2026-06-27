export default function StatsCards({ stats }) {
  if (!stats) return null

  const byProv = Object.fromEntries((stats.byProvince || []).map(p => [p.province, p._count]))
  const cards = [
    { label: 'เหตุการณ์ทั้งหมด', value: stats.total, color: '#3b82f6', bg: '#eff6ff' },
    { label: 'ผู้เสียชีวิต', value: stats.totalDeaths || 0, color: '#ef4444', bg: '#fef2f2' },
    { label: 'ผู้บาดเจ็บ', value: stats.totalInjured || 0, color: '#f97316', bg: '#fff7ed' },
    { label: 'ยะลา', value: byProv['ยะลา'] || 0, color: '#8b5cf6', bg: '#f5f3ff' },
    { label: 'ปัตตานี', value: byProv['ปัตตานี'] || 0, color: '#d97706', bg: '#fffbeb' },
    { label: 'นราธิวาส', value: byProv['นราธิวาส'] || 0, color: '#16a34a', bg: '#f0fdf4' }
  ]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10, marginBottom: 16 }}>
      {cards.map(c => (
        <div key={c.label} style={{
          background: c.bg, borderRadius: 10, padding: '12px 14px',
          border: `1px solid ${c.color}22`,
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: c.color }}>{c.value}</div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{c.label}</div>
        </div>
      ))}
    </div>
  )
}
