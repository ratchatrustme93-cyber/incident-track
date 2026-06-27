import { deleteIncident } from '../api/incidents'

const TYPE_LABELS = {
  attack: 'โจมตี', bomb: 'ระเบิด', shooting: 'ลอบยิง', arson: 'เผา', other: 'อื่นๆ'
}
const TYPE_COLORS = {
  attack: '#ef4444', bomb: '#f97316', shooting: '#eab308', arson: '#a855f7', other: '#6b7280'
}
const TYPE_BG = {
  attack: '#fef2f2', bomb: '#fff7ed', shooting: '#fefce8', arson: '#faf5ff', other: '#f9fafb'
}

// onFocus = คลิกการ์ด (ไม่เปลี่ยน tab)
// onMapFocus = กดปุ่ม 📍 (เปลี่ยนไปแผนที่)
export default function IncidentList({ incidents, onEdit, onDeleted, onFocus, onMapFocus }) {
  const handleDelete = async (id) => {
    if (!confirm('ลบเหตุการณ์นี้?')) return
    await deleteIncident(id)
    onDeleted()
  }

  if (!incidents?.length) {
    return (
      <div style={{ textAlign: 'center', color: '#64748b', padding: 24, fontSize: 13 }}>
        ยังไม่มีข้อมูลเหตุการณ์
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', paddingRight: 2 }}>
      {incidents.map(inc => (
        <div key={inc.id} style={{
          background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10,
          padding: '10px 12px', display: 'flex', alignItems: 'flex-start', gap: 10,
          cursor: (onFocus || onMapFocus) ? 'pointer' : 'default',
          transition: 'all 0.15s', boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
        }}
          onClick={() => onFocus && onFocus(inc)}

          onMouseEnter={e => { e.currentTarget.style.borderColor = '#93c5fd'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(59,130,246,0.1)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.03)' }}
        >
          <div style={{
            width: 10, height: 10, borderRadius: '50%', marginTop: 5, flexShrink: 0,
            background: TYPE_COLORS[inc.type] || '#6b7280'
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{
                fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600,
                background: TYPE_BG[inc.type], color: TYPE_COLORS[inc.type],
                border: `1px solid ${TYPE_COLORS[inc.type]}33`
              }}>
                {TYPE_LABELS[inc.type] || inc.type}
              </span>
              <span style={{ fontSize: 11, color: '#64748b' }}>
                {new Date(inc.date).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}
              </span>
              <span style={{ fontSize: 11, color: '#374151' }}>
                {inc.province}{inc.district ? ` · ${inc.district}` : ''}
              </span>
            </div>

            {inc.description && (
              <div style={{ fontSize: 12, color: '#374151', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {inc.description}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, color: '#cbd5e1' }}>
                {'★'.repeat(inc.severity)}{'☆'.repeat(5 - inc.severity)}
              </span>
              {inc.deaths > 0 && (
                <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600, background: '#fef2f2', padding: '1px 6px', borderRadius: 6 }}>
                  เสียชีวิต {inc.deaths} คน
                </span>
              )}
              {inc.injured > 0 && (
                <span style={{ fontSize: 11, color: '#f97316', fontWeight: 600, background: '#fff7ed', padding: '1px 6px', borderRadius: 6 }}>
                  บาดเจ็บ {inc.injured} คน
                </span>
              )}
              {inc.sourceUrl && (
                <a href={inc.sourceUrl} target="_blank" rel="noreferrer"
                  onClick={e => e.stopPropagation()}
                  style={{ fontSize: 11, color: '#3b82f6', textDecoration: 'none' }}>
                  📰 อ้างอิง
                </a>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
            {onMapFocus && (
              <button onClick={e => { e.stopPropagation(); onMapFocus(inc) }} title="ดูบนแผนที่"
                style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#3b82f6', cursor: 'pointer', fontSize: 11 }}>
                📍
              </button>
            )}
            {onEdit && <>
              <button onClick={e => { e.stopPropagation(); onEdit(inc) }}
                style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#374151', cursor: 'pointer', fontSize: 11 }}>
                แก้ไข
              </button>
              <button onClick={e => { e.stopPropagation(); handleDelete(inc.id) }}
                style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#ef4444', cursor: 'pointer', fontSize: 11 }}>
                ลบ
              </button>
            </>}
          </div>
        </div>
      ))}
    </div>
  )
}
