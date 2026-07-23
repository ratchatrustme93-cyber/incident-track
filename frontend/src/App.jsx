import { useState, useEffect, useCallback, useRef } from 'react'
import MapView from './components/MapView'
import IncidentForm from './components/IncidentForm'
import StatsCards from './components/StatsCards'
import { TypePieChart, TimelineChart, HourlyChart } from './components/Charts'
import IncidentList from './components/IncidentList'
import DraftList from './components/DraftList'
import { getIncidents, getStats, getDrafts, subscribeIncidents } from './api/incidents'
import IntelAnalysis from './components/IntelAnalysis'
import MovementAnalysis from './components/MovementAnalysis'
import ClusterAnalysis from './components/ClusterAnalysis'
import LoginModal from './components/LoginModal'

const ALL_TABS = ['แผนที่', 'วิเคราะห์', 'รายการ', 'ข่าวกรอง', 'ความเคลื่อนไหว', 'เซลล์', 'รอยืนยัน']
const PUBLIC_TABS = ['แผนที่', 'วิเคราะห์', 'รายการ', 'ข่าวกรอง', 'ความเคลื่อนไหว', 'เซลล์']

export default function App() {
  const [tab, setTab] = useState('แผนที่')
  const [incidents, setIncidents] = useState([])
  const [stats, setStats] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [clickedCoords, setClickedCoords] = useState(null)
  const [filters, setFilters] = useState({ province: '', type: '', from: '', to: '' })
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [focusedIncident, setFocusedIncident] = useState(null)
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem('it_token')
    const u = localStorage.getItem('it_user')
    return t && u ? { username: u } : null
  })
  const [showLogin, setShowLogin] = useState(false)
  const keySeq = useRef('')

  const load = useCallback(async () => {
    const params = {}
    if (filters.province) params.province = filters.province
    if (filters.type) params.type = filters.type
    if (filters.from) params.from = filters.from
    if (filters.to) params.to = filters.to
    const [inc, st, dr] = await Promise.all([getIncidents(params), getStats(params), getDrafts()])
    setIncidents(inc)
    setStats(st)
    setDrafts(dr)
  }, [filters])

  const [lastUpdated, setLastUpdated] = useState(null)

  useEffect(() => {
    load().then(() => setLastUpdated(new Date()))
  }, [load])

  // keyboard shortcut ซ่อน: พิมพ์ "bt04" เพื่อเปิด login
  useEffect(() => {
    const handler = (e) => {
      keySeq.current = (keySeq.current + e.key).slice(-4)
      if (keySeq.current === 'bt04') { setShowLogin(true); keySeq.current = '' }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleLogin = (data) => { setUser(data); setShowLogin(false) }
  const handleLogout = () => {
    localStorage.removeItem('it_token')
    localStorage.removeItem('it_user')
    setUser(null)
  }

  // realtime ผ่าน SSE — โหลดใหม่ทันทีเมื่อ backend แจ้งว่าข้อมูลเปลี่ยน
  useEffect(() => {
    const es = subscribeIncidents(() => {
      load().then(() => setLastUpdated(new Date()))
    })
    return () => es.close()
  }, [load])

  // auto-refresh ทุก 5 นาที — fallback เผื่อ SSE หลุด และเก็บข้อมูลจาก sync script (RSS/ACLED)
  useEffect(() => {
    const interval = setInterval(() => {
      load().then(() => setLastUpdated(new Date()))
    }, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [load])

  const handleMapClick = (lat, lng) => {
    setClickedCoords({ lat, lng })
    setShowForm(true)
    setEditing(null)
  }

  const handleSaved = () => {
    setShowForm(false)
    setEditing(null)
    setClickedCoords(null)
    load()
  }

  const s = {
    sidebar: {
      width: sidebarOpen ? 340 : 0,
      minWidth: sidebarOpen ? 340 : 0,
      background: '#ffffff', borderRight: sidebarOpen ? '1px solid #e2e8f0' : 'none',
      display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0,
      transition: 'width 0.25s ease, min-width 0.25s ease'
    },
    sideHeader: {
      padding: '14px 16px', borderBottom: '1px solid #e2e8f0',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      background: '#ffffff'
    },
    filterRow: {
      display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, padding: '10px 16px',
      borderBottom: '1px solid #f1f5f9', background: '#f8fafc'
    },
    select: {
      width: '100%', padding: '5px 8px', borderRadius: 6,
      background: '#ffffff', border: '1px solid #e2e8f0',
      color: '#374151', fontSize: 12
    }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: '#f1f5f9', position: 'relative' }}>
      {showLogin && <LoginModal onLogin={handleLogin} onClose={() => setShowLogin(false)} />}

      {/* sidebar */}
      <div style={{ display: 'flex', flexShrink: 0 }}>
        <div style={s.sidebar}>
        <div style={s.sideHeader}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>Incident Tracker</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>จชต. — ยะลา · ปัตตานี · นราธิวาส</div>
          </div>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 11, color: '#22c55e' }}>● {user.username}</span>
              <button onClick={handleLogout} style={{
                padding: '4px 8px', borderRadius: 5, border: '1px solid #e2e8f0',
                background: '#f8fafc', color: '#374151', cursor: 'pointer', fontSize: 11
              }}>ออก</button>
              <button onClick={() => { setShowForm(!showForm); setEditing(null); setClickedCoords(null) }} style={{
                padding: '6px 12px', borderRadius: 6, border: 'none',
                background: showForm ? '#dbeafe' : '#3b82f6', color: showForm ? '#1d4ed8' : 'white',
                cursor: 'pointer', fontSize: 12, fontWeight: 600
              }}>
                {showForm ? 'ปิด' : '+ บันทึกเหตุ'}
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#cbd5e1', userSelect: 'none' }}>🔒</div>
          )}
        </div>

        {/* filters */}
        <div style={{ ...s.filterRow, gridTemplateColumns: '1fr 1fr' }}>
          <select value={filters.province} onChange={e => setFilters(f => ({ ...f, province: e.target.value }))} style={s.select}>
            <option value="">ทุกจังหวัด</option>
            {['ยะลา', 'ปัตตานี', 'นราธิวาส'].map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))} style={s.select}>
            <option value="">ทุกประเภท</option>
            {[['attack','โจมตี'],['bomb','ระเบิด'],['shooting','ลอบยิง'],['arson','เผา'],['other','อื่นๆ']].map(([v,l]) =>
              <option key={v} value={v}>{l}</option>
            )}
          </select>
          <input type="date" value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))}
            style={s.select} />
          <input type="date" value={filters.to} onChange={e => setFilters(f => ({ ...f, to: e.target.value }))}
            style={s.select} />
        </div>
        {(filters.province || filters.type || filters.from || filters.to) && (
          <div style={{ padding: '4px 16px', borderBottom: '1px solid #1e293b' }}>
            <button onClick={() => setFilters({ province: '', type: '', from: '', to: '' })}
              style={{ fontSize: 11, color: '#3b82f6', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>
              ✕ ล้างตัวกรองทั้งหมด
            </button>
          </div>
        )}

        {/* form or list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', background: '#ffffff' }}>
          {user && (showForm || editing) ? (
            <>
              <div style={{ fontSize: 12, color: '#3b82f6', marginBottom: 10 }}>
                {editing ? 'แก้ไขเหตุการณ์' : '📍 คลิกบนแผนที่เพื่อเลือกพิกัด หรือกรอกเอง'}
              </div>
              <IncidentForm
                editing={editing}
                clickedCoords={clickedCoords}
                onSaved={handleSaved}
                onCancel={() => { setShowForm(false); setEditing(null); setClickedCoords(null) }}
              />
            </>
          ) : (
            <>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                เหตุการณ์ล่าสุด ({incidents.length} รายการ)
              </div>
              <IncidentList
                incidents={incidents}
                onEdit={user ? (inc) => { setEditing(inc); setShowForm(false) } : null}
                onDeleted={load}
                onFocus={(inc) => { setFocusedIncident(inc); setTab('แผนที่') }}
                onMapFocus={(inc) => { setFocusedIncident(inc); setTab('แผนที่') }}
              />
            </>
          )}
        </div>
        </div>{/* end sidebar inner */}

        {/* toggle button */}
        <button
          onClick={() => setSidebarOpen(v => !v)}
          title={sidebarOpen ? 'ย่อ sidebar' : 'ขยาย sidebar'}
          style={{
            position: 'absolute', top: '50%', left: sidebarOpen ? 340 : 0,
            transform: 'translateY(-50%)',
            zIndex: 1100, width: 18, height: 48,
            background: '#ffffff', border: '1px solid #e2e8f0',
            borderLeft: sidebarOpen ? 'none' : '1px solid #e2e8f0',
            borderRadius: sidebarOpen ? '0 6px 6px 0' : '0 6px 6px 0',
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '2px 0 6px rgba(0,0,0,0.06)',
            color: '#374151', fontSize: 10, padding: 0,
            transition: 'left 0.25s ease'
          }}
        >
          {sidebarOpen ? '‹' : '›'}
        </button>
      </div>{/* end sidebar wrapper */}

      {/* main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* tabs */}
        <div style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'stretch', overflow: 'hidden' }}>
          <div style={{ display: 'flex', gap: 1, overflowX: 'auto', flexShrink: 0, scrollbarWidth: 'none', padding: '0 8px' }}>
            {(user ? ALL_TABS : PUBLIC_TABS).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                padding: '10px 14px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
                background: 'transparent', fontSize: 12, fontWeight: tab === t ? 600 : 400,
                color: tab === t ? '#3b82f6' : '#374151',
                borderBottom: tab === t ? '2px solid #3b82f6' : '2px solid transparent',
              }}>
                {t}
                {t === 'รอยืนยัน' && drafts.length > 0 && (
                  <span style={{ marginLeft: 5, background: '#f59e0b', color: '#fff', borderRadius: 10, fontSize: 10, padding: '1px 5px', fontWeight: 700 }}>
                    {drafts.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, color: '#64748b', padding: '0 12px', flexShrink: 0 }}>
            {tab === 'แผนที่' && user && <span>คลิกบนแผนที่เพื่อเพิ่มเหตุการณ์</span>}
            {lastUpdated && (
              <span>🔄 {lastUpdated.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>
        </div>

        {/* content */}
        <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>

          {tab === 'แผนที่' && (
            <MapView incidents={incidents} onMapClick={handleMapClick} flyTo={focusedIncident} />
          )}

          {tab === 'วิเคราะห์' && (
            <div style={{ padding: 16, overflowY: 'auto', height: '100%', background: '#f8fafc' }}>
              <StatsCards stats={stats} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>ประเภทเหตุการณ์</div>
                  <TypePieChart byType={stats?.byType} />
                </div>
                <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>รายเดือน</div>
                  <TimelineChart allWithDate={stats?.allWithDate} />
                </div>
                <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, fontWeight: 600 }}>ช่วงเวลา (รายชั่วโมง)</div>
                  <HourlyChart allWithDate={stats?.allWithDate} />
                </div>
              </div>

              {stats?.recent?.length > 0 && (
                <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', marginTop: 12, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10, fontWeight: 600 }}>เหตุการณ์ล่าสุด 5 รายการ</div>
                  {stats.recent.map(inc => (
                    <div key={inc.id} style={{ display: 'flex', gap: 10, padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12 }}>
                      <span style={{ color: '#64748b', width: 80, flexShrink: 0 }}>
                        {new Date(inc.date).toLocaleDateString('th-TH', { dateStyle: 'short' })}
                      </span>
                      <span style={{ color: '#374151' }}>{inc.province} — {inc.description?.slice(0, 60) || '-'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'รายการ' && (
            <div style={{ padding: 16, overflowY: 'auto', height: '100%', background: '#f8fafc' }}>
              <StatsCards stats={stats} />
              <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10, fontWeight: 600 }}>
                  รายการเหตุการณ์ทั้งหมด ({incidents.length} รายการ)
                </div>
                <IncidentList
                  incidents={incidents}
                  onEdit={user ? (inc) => { setEditing(inc); setTab('แผนที่') } : null}
                  onDeleted={load}
                  onFocus={(inc) => { setFocusedIncident(inc); setTab('แผนที่') }}
                  onMapFocus={(inc) => { setFocusedIncident(inc); setTab('แผนที่') }}
                />
              </div>
            </div>
          )}

          {tab === 'ข่าวกรอง' && <IntelAnalysis />}

          {tab === 'ความเคลื่อนไหว' && <MovementAnalysis flyTo={focusedIncident} />}

          {tab === 'เซลล์' && <ClusterAnalysis />}

          {tab === 'รอยืนยัน' && (
            <div style={{ padding: 16, overflowY: 'auto', height: '100%', background: '#f8fafc' }}>
              <div style={{ marginBottom: 12, padding: '10px 14px', background: '#eff6ff', borderRadius: 10, fontSize: 12, color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
                📰 ข่าวดึงอัตโนมัติจาก Google News — กด <b>ยืนยัน</b> เพื่อปรับพิกัดและเพิ่มลงแผนที่ หรือ <b>ลบ</b> ถ้าไม่เกี่ยวข้อง
              </div>
              <div style={{ background: '#ffffff', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10, fontWeight: 600 }}>
                  รอยืนยัน {drafts.length} รายการ
                </div>
                <DraftList drafts={drafts} onRefresh={load} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
