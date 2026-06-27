import { useState } from 'react'
import { confirmIncident, deleteIncident } from '../api/incidents'

const TYPE_LABELS = { attack: 'โจมตี', bomb: 'ระเบิด', shooting: 'ลอบยิง', arson: 'เผา', other: 'อื่นๆ' }
const TYPE_COLORS = { attack: '#ef4444', bomb: '#f97316', shooting: '#eab308', arson: '#a855f7', other: '#6b7280' }
const TYPE_BG = { attack: '#fef2f2', bomb: '#fff7ed', shooting: '#fefce8', arson: '#faf5ff', other: '#f9fafb' }

const PROVINCE_COORDS = {
  'ยะลา': { lat: '6.5418', lng: '101.2804' },
  'ปัตตานี': { lat: '6.8692', lng: '101.2501' },
  'นราธิวาส': { lat: '6.4255', lng: '101.8253' }
}

function ConfirmForm({ draft, onDone, onClose }) {
  const defaults = PROVINCE_COORDS[draft.province] || { lat: '', lng: '' }
  const [form, setForm] = useState({
    lat: String(draft.lat || defaults.lat),
    lng: String(draft.lng || defaults.lng),
    district: draft.district || '',
    type: draft.type || 'other',
    severity: draft.severity || 2,
    deaths: draft.deaths || 0,
    injured: draft.injured || 0
  })
  const [loading, setLoading] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async e => {
    e.preventDefault()
    setLoading(true)
    await confirmIncident(draft.id, form)
    onDone()
  }

  const inp = {
    width: '100%', padding: '6px 9px', borderRadius: 7,
    background: '#f8fafc', border: '1px solid #e2e8f0',
    color: '#1e293b', fontSize: 12, boxSizing: 'border-box'
  }
  const lbl = { display: 'block', fontSize: 11, color: '#374151', marginBottom: 2 }

  return (
    <form onSubmit={submit} style={{ marginTop: 10, padding: 12, background: '#f0fdf4', borderRadius: 8, border: '1px solid #bbf7d0' }}>
      <div style={{ fontSize: 11, color: '#16a34a', marginBottom: 8, fontWeight: 600 }}>
        📍 ปรับพิกัดให้ตรงจุด (ค่าเริ่มต้น = กลางจังหวัด)
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div><label style={lbl}>Latitude</label><input value={form.lat} onChange={set('lat')} required style={inp} /></div>
        <div><label style={lbl}>Longitude</label><input value={form.lng} onChange={set('lng')} required style={inp} /></div>
        <div><label style={lbl}>อำเภอ</label><input value={form.district} onChange={set('district')} style={inp} /></div>
        <div>
          <label style={lbl}>ประเภท</label>
          <select value={form.type} onChange={set('type')} style={inp}>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div><label style={lbl}>ผู้เสียชีวิต</label><input type="number" min={0} value={form.deaths} onChange={set('deaths')} style={{ ...inp, borderColor: form.deaths > 0 ? '#fca5a5' : '#e2e8f0', background: form.deaths > 0 ? '#fef2f2' : '#f8fafc' }} /></div>
        <div><label style={lbl}>ผู้บาดเจ็บ</label><input type="number" min={0} value={form.injured} onChange={set('injured')} style={{ ...inp, borderColor: form.injured > 0 ? '#fdba74' : '#e2e8f0', background: form.injured > 0 ? '#fff7ed' : '#f8fafc' }} /></div>
      </div>
      <div style={{ marginTop: 8 }}>
        <label style={lbl}>ความรุนแรง ({form.severity}/5)</label>
        <input type="range" min={1} max={5} value={form.severity} onChange={set('severity')} style={{ width: '100%', accentColor: '#ef4444' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        <button type="submit" disabled={loading} style={{ flex: 1, padding: '7px 0', borderRadius: 7, border: 'none', background: loading ? '#e2e8f0' : '#16a34a', color: loading ? '#64748b' : 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
          {loading ? '...' : '✓ ยืนยัน'}
        </button>
        <button type="button" onClick={onClose} style={{ padding: '7px 14px', borderRadius: 7, border: '1px solid #e2e8f0', background: '#f8fafc', color: '#374151', fontSize: 12, cursor: 'pointer' }}>ยกเลิก</button>
      </div>
    </form>
  )
}

export default function DraftList({ drafts, onRefresh }) {
  const [confirming, setConfirming] = useState(null)

  const handleDelete = async (id) => {
    if (!confirm('ลบข่าวนี้?')) return
    await deleteIncident(id)
    onRefresh()
  }

  if (!drafts?.length) {
    return <div style={{ textAlign: 'center', color: '#64748b', padding: 24, fontSize: 13 }}>ไม่มีข่าวรอยืนยัน</div>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {drafts.map(d => (
        <div key={d.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 12px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, fontWeight: 600, background: TYPE_BG[d.type], color: TYPE_COLORS[d.type], border: `1px solid ${TYPE_COLORS[d.type]}33` }}>
                  {TYPE_LABELS[d.type] || d.type}
                </span>
                <span style={{ fontSize: 11, color: '#f59e0b', fontWeight: 600 }}>{d.province}</span>
                <span style={{ fontSize: 11, color: '#64748b' }}>{new Date(d.date).toLocaleDateString('th-TH', { dateStyle: 'short' })}</span>
              </div>
              <div style={{ fontSize: 12, color: '#374151', marginTop: 5 }}>{d.description}</div>
              {d.sourceUrl && (
                <a href={d.sourceUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#3b82f6', marginTop: 4, display: 'inline-block' }}>
                  อ่านข่าวต้นฉบับ →
                </a>
              )}
            </div>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              <button onClick={() => setConfirming(confirming === d.id ? null : d.id)}
                style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#16a34a', cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>
                ยืนยัน
              </button>
              <button onClick={() => handleDelete(d.id)}
                style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #fecaca', background: '#fef2f2', color: '#ef4444', cursor: 'pointer', fontSize: 11 }}>
                ลบ
              </button>
            </div>
          </div>
          {confirming === d.id && (
            <ConfirmForm draft={d} onDone={() => { setConfirming(null); onRefresh() }} onClose={() => setConfirming(null)} />
          )}
        </div>
      ))}
    </div>
  )
}
