import { useState, useEffect } from 'react'
import { createIncident, updateIncident } from '../api/incidents'

const TYPES = [
  { value: 'attack', label: 'โจมตี' },
  { value: 'bomb', label: 'ระเบิด' },
  { value: 'shooting', label: 'ลอบยิง' },
  { value: 'arson', label: 'เผา' },
  { value: 'other', label: 'อื่นๆ' }
]

const PROVINCES = ['ยะลา', 'ปัตตานี', 'นราธิวาส']

const empty = {
  date: new Date().toISOString().slice(0, 16),
  province: 'ยะลา',
  district: '',
  subdistrict: '',
  lat: '',
  lng: '',
  type: 'attack',
  severity: 3,
  deaths: 0,
  injured: 0,
  description: ''
}

export default function IncidentForm({ editing, clickedCoords, onSaved, onCancel }) {
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (editing) {
      setForm({
        date: new Date(editing.date).toISOString().slice(0, 16),
        province: editing.province,
        district: editing.district || '',
        subdistrict: editing.subdistrict || '',
        lat: editing.lat,
        lng: editing.lng,
        type: editing.type,
        severity: editing.severity,
        deaths: editing.deaths || 0,
        injured: editing.injured || 0,
        description: editing.description || ''
      })
    } else {
      setForm(empty)
    }
  }, [editing])

  useEffect(() => {
    if (clickedCoords) {
      setForm(f => ({ ...f, lat: clickedCoords.lat.toFixed(6), lng: clickedCoords.lng.toFixed(6) }))
    }
  }, [clickedCoords])

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (editing) {
        await updateIncident(editing.id, form)
      } else {
        await createIncident(form)
      }
      onSaved()
      setForm(empty)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
    } finally {
      setLoading(false)
    }
  }

  const s = {
    label: { display: 'block', fontSize: 12, color: '#374151', marginBottom: 4, fontWeight: 500 },
    input: {
      width: '100%', padding: '7px 10px', borderRadius: 7,
      background: '#f8fafc', border: '1px solid #e2e8f0',
      color: '#1e293b', fontSize: 13, outline: 'none', boxSizing: 'border-box'
    },
    row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <label style={s.label}>วันที่ / เวลา</label>
        <input type="datetime-local" value={form.date} onChange={set('date')} required style={s.input} />
      </div>

      <div style={s.row}>
        <div>
          <label style={s.label}>จังหวัด</label>
          <select value={form.province} onChange={set('province')} required style={s.input}>
            {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label style={s.label}>ประเภทเหตุ</label>
          <select value={form.type} onChange={set('type')} required style={s.input}>
            {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <div style={s.row}>
        <div>
          <label style={s.label}>อำเภอ</label>
          <input value={form.district} onChange={set('district')} placeholder="อำเภอ" style={s.input} />
        </div>
        <div>
          <label style={s.label}>ตำบล</label>
          <input value={form.subdistrict} onChange={set('subdistrict')} placeholder="ตำบล" style={s.input} />
        </div>
      </div>

      <div style={s.row}>
        <div>
          <label style={s.label}>Latitude <span style={{ color: '#60a5fa', fontSize: 10 }}>(คลิกบนแผนที่)</span></label>
          <input value={form.lat} onChange={set('lat')} placeholder="6.xxxxxx" required style={s.input} />
        </div>
        <div>
          <label style={s.label}>Longitude</label>
          <input value={form.lng} onChange={set('lng')} placeholder="101.xxxxxx" required style={s.input} />
        </div>
      </div>

      <div>
        <label style={s.label}>ความรุนแรง ({form.severity}/5)</label>
        <input type="range" min={1} max={5} value={form.severity}
          onChange={set('severity')} style={{ width: '100%', accentColor: '#ef4444' }} />
      </div>

      <div style={s.row}>
        <div>
          <label style={s.label}>ผู้เสียชีวิต</label>
          <input type="number" min={0} value={form.deaths} onChange={set('deaths')} style={{ ...s.input, borderColor: form.deaths > 0 ? '#ef4444' : '#e2e8f0', background: form.deaths > 0 ? '#fef2f2' : '#f8fafc' }} />
        </div>
        <div>
          <label style={s.label}>ผู้บาดเจ็บ</label>
          <input type="number" min={0} value={form.injured} onChange={set('injured')} style={{ ...s.input, borderColor: form.injured > 0 ? '#f97316' : '#e2e8f0', background: form.injured > 0 ? '#fff7ed' : '#f8fafc' }} />
        </div>
      </div>

      <div>
        <label style={s.label}>รายละเอียด</label>
        <textarea value={form.description} onChange={set('description')}
          rows={3} placeholder="รายละเอียดเหตุการณ์..."
          style={{ ...s.input, resize: 'vertical' }} />
      </div>

      {error && <div style={{ color: '#ef4444', fontSize: 12, background: '#fef2f2', padding: '8px 10px', borderRadius: 7, border: '1px solid #fecaca' }}>{error}</div>}

      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={loading} style={{
          flex: 1, padding: '9px 0', borderRadius: 8, border: 'none',
          background: loading ? '#e2e8f0' : '#3b82f6', color: loading ? '#94a3b8' : 'white',
          fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', fontSize: 13
        }}>
          {loading ? 'กำลังบันทึก...' : editing ? 'อัพเดต' : 'บันทึกเหตุการณ์'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} style={{
            padding: '9px 16px', borderRadius: 8, border: '1px solid #e2e8f0',
            background: '#f8fafc', color: '#374151', cursor: 'pointer', fontSize: 13
          }}>ยกเลิก</button>
        )}
      </div>
    </form>
  )
}
