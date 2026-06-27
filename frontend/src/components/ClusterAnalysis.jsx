import { useEffect, useState } from 'react'
import { getClusters } from '../api/incidents'

const TYPE_TH = { bomb: 'ระเบิด', shooting: 'ลอบยิง', attack: 'โจมตี', arson: 'เผา', other: 'อื่นๆ' }
const TYPE_COLOR = { bomb: '#f97316', shooting: '#eab308', attack: '#ef4444', arson: '#a855f7', other: '#6b7280' }
const TYPE_BG   = { bomb: '#fff7ed', shooting: '#fefce8', attack: '#fef2f2', arson: '#faf5ff', other: '#f9fafb' }
const CARD = { background: '#ffffff', borderRadius: 10, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }

function threatLevel(score, max) {
  const p = score / max
  if (p > 0.7) return { label: 'อันตรายสูงมาก', color: '#ef4444', bg: '#fef2f2' }
  if (p > 0.45) return { label: 'อันตรายสูง',    color: '#f97316', bg: '#fff7ed' }
  if (p > 0.2)  return { label: 'ปานกลาง',       color: '#eab308', bg: '#fefce8' }
  return              { label: 'ต่ำ',             color: '#22c55e', bg: '#f0fdf4' }
}

function dayLabel(d) {
  if (d === 0) return 'วันนี้'
  if (d <= 7)  return `${d} วันที่แล้ว`
  if (d <= 30) return `${Math.round(d / 7)} สัปดาห์ที่แล้ว`
  return `${Math.round(d / 30)} เดือนที่แล้ว`
}

function ClusterCard({ cluster, maxScore, expanded, onToggle }) {
  const tl = threatLevel(cluster.threatScore, maxScore)
  const typeEntries = Object.entries(cluster.typeCount).sort((a, b) => b[1] - a[1])

  return (
    <div style={{ ...CARD, overflow: 'hidden', transition: 'box-shadow 0.15s' }}>
      {/* header */}
      <div
        onClick={onToggle}
        style={{ padding: '12px 14px', cursor: 'pointer', borderLeft: `4px solid ${tl.color}` }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: tl.color, background: tl.bg, padding: '2px 8px', borderRadius: 8, border: `1px solid ${tl.color}33`, letterSpacing: 1 }}>
            {cluster.cellId}
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#1e293b' }}>
            {cluster.provinces.join(' · ')}
          </span>
          <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 8, background: tl.bg, color: tl.color, border: `1px solid ${tl.color}33`, fontWeight: 700, marginLeft: 'auto' }}>
            {tl.label}
          </span>
        </div>

        {/* stats row */}
        <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: tl.color }}>{cluster.count}</div>
            <div style={{ fontSize: 10, color: '#374151' }}>เหตุการณ์</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#ef4444' }}>{cluster.totalDeaths}</div>
            <div style={{ fontSize: 10, color: '#374151' }}>เสียชีวิต</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#f97316' }}>{cluster.totalInjured}</div>
            <div style={{ fontSize: 10, color: '#374151' }}>บาดเจ็บ</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: cluster.recentCount > 0 ? '#ef4444' : '#374151' }}>{cluster.recentCount}</div>
            <div style={{ fontSize: 10, color: '#374151' }}>90 วันล่าสุด</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: cluster.daysSinceActive <= 30 ? '#ef4444' : '#374151', fontWeight: 600 }}>
              {dayLabel(cluster.daysSinceActive)}
            </div>
            <div style={{ fontSize: 10, color: '#374151' }}>ปฏิบัติการล่าสุด</div>
          </div>
        </div>

        {/* type badges + districts */}
        <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {typeEntries.map(([type, count]) => (
            <span key={type} style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 8, fontWeight: 600,
              background: TYPE_BG[type], color: TYPE_COLOR[type], border: `1px solid ${TYPE_COLOR[type]}33`
            }}>
              {TYPE_TH[type]} ×{count}
            </span>
          ))}
          <span style={{ fontSize: 10, color: '#374151', marginLeft: 4 }}>
            {cluster.districts.slice(0, 3).join(' · ')}
            {cluster.districts.length > 3 && ` +${cluster.districts.length - 3}`}
          </span>
        </div>

        {/* date range */}
        <div style={{ marginTop: 6, fontSize: 10, color: '#374151' }}>
          📅 {new Date(cluster.firstSeen).toLocaleDateString('th-TH', { dateStyle: 'short' })}
          {' → '}
          {new Date(cluster.lastSeen).toLocaleDateString('th-TH', { dateStyle: 'short' })}
          <span style={{ marginLeft: 8, color: '#374151' }}>
            ({Math.round((new Date(cluster.lastSeen) - new Date(cluster.firstSeen)) / 864e5)} วัน)
          </span>
        </div>
      </div>

      {/* expanded: incident list */}
      {expanded && (
        <div style={{ borderTop: '1px solid #f1f5f9' }}>
          <div style={{ padding: '8px 14px', background: '#f8fafc', fontSize: 11, color: '#374151', fontWeight: 600 }}>
            เหตุการณ์ในกลุ่ม (10 ล่าสุด)
          </div>
          {cluster.incidents.map((inc, i) => (
            <div key={inc.id} style={{
              padding: '8px 14px', borderBottom: '1px solid #f8fafc',
              display: 'flex', gap: 10, alignItems: 'flex-start',
              background: i % 2 === 0 ? '#ffffff' : '#fafafa'
            }}>
              <div style={{ width: 4, height: 4, borderRadius: '50%', background: TYPE_COLOR[inc.type], marginTop: 6, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 6, background: TYPE_BG[inc.type], color: TYPE_COLOR[inc.type], fontWeight: 600, border: `1px solid ${TYPE_COLOR[inc.type]}33` }}>
                    {TYPE_TH[inc.type]}
                  </span>
                  <span style={{ fontSize: 10, color: '#374151' }}>
                    {new Date(inc.date).toLocaleDateString('th-TH', { dateStyle: 'short' })}
                  </span>
                  <span style={{ fontSize: 10, color: '#374151' }}>
                    {inc.province}{inc.district ? ` · ${inc.district}` : ''}
                  </span>
                  {inc.deaths > 0 && <span style={{ fontSize: 10, color: '#ef4444', fontWeight: 700 }}>ดับ {inc.deaths}</span>}
                  {inc.injured > 0 && <span style={{ fontSize: 10, color: '#f97316' }}>เจ็บ {inc.injured}</span>}
                </div>
                {inc.description && (
                  <div style={{ fontSize: 11, color: '#374151', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {inc.description}
                  </div>
                )}
              </div>
              {inc.sourceUrl && (
                <a href={inc.sourceUrl} target="_blank" rel="noreferrer"
                  style={{ fontSize: 10, color: '#3b82f6', textDecoration: 'none', flexShrink: 0 }}>
                  📰
                </a>
              )}
            </div>
          ))}
          {cluster.count > 10 && (
            <div style={{ padding: '6px 14px', fontSize: 10, color: '#374151', background: '#f8fafc', textAlign: 'center' }}>
              + {cluster.count - 10} เหตุการณ์ที่เหลือ
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function ClusterAnalysis() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(null)
  const [filter, setFilter] = useState('all') // all | active | high

  useEffect(() => {
    getClusters()
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) return <div style={{ color: '#374151', padding: 32, textAlign: 'center' }}>กำลังวิเคราะห์กลุ่มปฏิบัติการ...</div>
  if (!data) return null

  const maxScore = data.clusters[0]?.threatScore || 1

  const filtered = data.clusters.filter(c => {
    if (filter === 'active') return c.daysSinceActive <= 90
    if (filter === 'high')   return c.threatScore / maxScore > 0.45
    return true
  })

  const totalDeaths   = data.clusters.reduce((s, c) => s + c.totalDeaths, 0)
  const totalInjured  = data.clusters.reduce((s, c) => s + c.totalInjured, 0)
  const activeGroups  = data.clusters.filter(c => c.daysSinceActive <= 90).length

  return (
    <div style={{ padding: 16, overflowY: 'auto', height: '100%', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* header */}
      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '12px 16px' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#ef4444' }}>⚡ การเชื่อมโยงเซลล์ปฏิบัติการ BRN</div>
        <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>
          วิเคราะห์จากยุทธวิธีเดียวกัน + ระยะ ≤20km + ช่วงเวลา ≤7 วัน
        </div>
      </div>

      {/* summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {[
          { label: 'กลุ่มที่ตรวจพบ', value: data.total, color: '#ef4444', bg: '#fef2f2' },
          { label: 'ยังเคลื่อนไหว (90 วัน)', value: activeGroups, color: '#f97316', bg: '#fff7ed' },
          { label: 'ยอดผู้เสียชีวิต', value: totalDeaths, color: '#dc2626', bg: '#fef2f2' },
          { label: 'ยอดบาดเจ็บ', value: totalInjured, color: '#ea580c', bg: '#fff7ed' },
        ].map(c => (
          <div key={c.label} style={{ background: c.bg, borderRadius: 10, padding: '12px 14px', border: `1px solid ${c.color}22`, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: c.color }}>{c.value}</div>
            <div style={{ fontSize: 10, color: '#374151', marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* filter tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[
          { key: 'all',    label: `ทั้งหมด (${data.total})` },
          { key: 'active', label: `ยังเคลื่อนไหว (${activeGroups})` },
          { key: 'high',   label: 'ภัยสูง' },
        ].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)} style={{
            padding: '6px 14px', borderRadius: 20, border: '1px solid #e2e8f0', cursor: 'pointer', fontSize: 12,
            background: filter === f.key ? '#ef4444' : '#ffffff',
            color: filter === f.key ? '#ffffff' : '#374151',
            fontWeight: filter === f.key ? 700 : 400,
          }}>{f.label}</button>
        ))}
        <div style={{ marginLeft: 'auto', fontSize: 11, color: '#374151', display: 'flex', alignItems: 'center' }}>
          แสดง {filtered.length} กลุ่ม
        </div>
      </div>

      {/* cluster list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filtered.map(c => (
          <ClusterCard
            key={c.cellId}
            cluster={c}
            maxScore={maxScore}
            expanded={expanded === c.cellId}
            onToggle={() => setExpanded(expanded === c.cellId ? null : c.cellId)}
          />
        ))}
        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', color: '#374151', padding: 32 }}>ไม่พบกลุ่มตามเงื่อนไขนี้</div>
        )}
      </div>
    </div>
  )
}
