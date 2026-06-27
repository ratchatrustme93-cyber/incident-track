import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getMovement, getCellTowers, getCellAnalysis } from '../api/incidents'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const TYPE_TH = { bomb: 'ระเบิด', shooting: 'ลอบยิง', attack: 'โจมตี', arson: 'เผา', other: 'อื่นๆ' }
const PROV_COLOR = { ยะลา: '#3b82f6', ปัตตานี: '#f59e0b', นราธิวาส: '#22c55e' }
const OP_COLOR = {
  'AIS': '#e11d48', 'True': '#7c3aed', 'True Move': '#7c3aed',
  'DTAC': '#0ea5e9', 'DTAC (NT)': '#0ea5e9', 'TOT': '#16a34a', 'NT': '#16a34a'
}
const TT = { background: '#fff', border: '1px solid #e2e8f0', fontSize: 11, color: '#374151', borderRadius: 8 }

function scoreToColor(pct) {
  if (pct > 0.7) return '#ef4444'
  if (pct > 0.45) return '#f97316'
  if (pct > 0.2) return '#eab308'
  return '#22c55e'
}
function scoreToLabel(pct) {
  if (pct > 0.7) return 'สูงมาก'
  if (pct > 0.45) return 'สูง'
  if (pct > 0.2) return 'ปานกลาง'
  return 'ต่ำ'
}

function MovementMap({ zones, showCells, cellTowers, flyTo }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const cellLayerRef = useRef(null)

  // fly to incident จาก sidebar
  useEffect(() => {
    if (!flyTo || !mapInstance.current) return
    mapInstance.current.flyTo([flyTo.lat, flyTo.lng], 14, { duration: 1.2 })
  }, [flyTo])

  // init map + incident zones
  useEffect(() => {
    if (mapInstance.current || !zones?.length) return
    mapInstance.current = L.map(mapRef.current, { center: [6.5, 101.5], zoom: 9, preferCanvas: true })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(mapInstance.current)

    const maxScore = zones[0]?.score || 1
    zones.forEach(z => {
      const pct = z.score / maxScore
      const color = scoreToColor(pct)
      const radius = Math.max(3000, z.spread * 1000 * 1.5)

      L.circle([z.centLat, z.centLng], { radius, color, fillColor: color, fillOpacity: 0.08, weight: 1.5, dashArray: '4 4' }).addTo(mapInstance.current)

      const opIcon = L.divIcon({
        className: '',
        html: `<div style="width:${8 + pct * 14}px;height:${8 + pct * 14}px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 0 8px ${color};opacity:0.85;"></div>`,
        iconAnchor: [7, 7]
      })
      L.marker([z.centLat, z.centLng], { icon: opIcon })
        .bindPopup(`<div style="min-width:180px;font-family:sans-serif"><b style="color:${color}">${z.district} · ${z.province}</b><hr style="margin:6px 0;border-color:#eee"><div style="font-size:12px">เหตุการณ์: <b>${z.count}</b> | ดับ: <b style="color:#ef4444">${z.totalDeaths}</b> | เจ็บ: <b style="color:#f97316">${z.totalInjured}</b></div><div style="font-size:12px">ยุทธวิธีหลัก: <b>${TYPE_TH[z.dominantType]}</b></div><div style="font-size:11px;color:${color};margin-top:4px">ระดับภัย: ${scoreToLabel(pct)}</div></div>`)
        .addTo(mapInstance.current)

      if (pct > 0.3) {
        const hideIcon = L.divIcon({
          className: '',
          html: `<div style="width:12px;height:12px;background:#334155;border:2px solid ${color};transform:rotate(45deg);box-shadow:0 0 6px ${color}88;"></div>`,
          iconAnchor: [6, 6]
        })
        L.marker([z.hideoutLat, z.hideoutLng], { icon: hideIcon })
          .bindPopup(`<div style="font-family:sans-serif;min-width:160px"><b style="color:${color}">⚠️ ที่กบดานโดยประมาณ</b><div style="font-size:11px;color:#666;margin-top:4px">${z.district} · ${z.province}</div><div style="font-size:11px;color:#888;margin-top:4px">ความน่าจะเป็น: ${Math.round(pct * 100)}%</div></div>`)
          .addTo(mapInstance.current)
        L.polyline([[z.centLat, z.centLng], [z.hideoutLat, z.hideoutLng]], { color, weight: 1.5, dashArray: '4 4', opacity: 0.6 }).addTo(mapInstance.current)
      }
    })

    const top = zones.slice(0, 5)
    for (let i = 0; i < top.length - 1; i++) {
      L.polyline([[top[i].centLat, top[i].centLng], [top[i + 1].centLat, top[i + 1].centLng]], {
        color: '#475569', weight: 2.5, dashArray: '8 6', opacity: 0.7
      }).addTo(mapInstance.current)
    }
  }, [zones])

  // cell tower layer toggle
  useEffect(() => {
    if (!mapInstance.current) return
    if (cellLayerRef.current) { cellLayerRef.current.forEach(m => m.remove()); cellLayerRef.current = null }
    if (!showCells || !cellTowers?.length) return

    const markers = cellTowers.map(t => {
      const color = OP_COLOR[t.operator] || '#64748b'
      return L.circleMarker([t.lat, t.lng], {
        radius: 4, fillColor: color, fillOpacity: 0.85, color: '#ffffff', weight: 1
      })
        .bindPopup(`<div style="font-family:sans-serif;min-width:150px"><b style="color:${color}">📡 ${t.operator}</b><div style="font-size:11px;color:#666;margin-top:4px">Cell ID: ${t.cellId}</div><div style="font-size:11px;color:#666">รัศมี: ${t.range} ม.</div></div>`, { maxWidth: 180 })
        .addTo(mapInstance.current)
    })
    cellLayerRef.current = markers
  }, [showCells, cellTowers])

  return <div ref={mapRef} style={{ height: '100%', width: '100%', borderRadius: 8 }} />
}

// ---- Panel: โซนปฏิบัติการ ----
function ZonePanel({ data, selected, onSelect }) {
  const maxScore = data.zones[0]?.score || 1
  return (
    <>
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
        {data.zones.map((z, i) => {
          const pct = z.score / maxScore
          const color = scoreToColor(pct)
          const isSel = selected?.district === z.district && selected?.province === z.province
          return (
            <div key={i} onClick={() => onSelect(z)}
              style={{ padding: '9px 12px', borderRadius: 7, marginBottom: 4, cursor: 'pointer', background: isSel ? '#f8fafc' : '#fff', border: `1px solid ${isSel ? color : '#e2e8f0'}`, transition: 'all 0.15s', boxShadow: isSel ? `0 1px 4px ${color}22` : 'none' }}
              onMouseEnter={e => { if (!isSel) e.currentTarget.style.borderColor = '#cbd5e1' }}
              onMouseLeave={e => { if (!isSel) e.currentTarget.style.borderColor = '#e2e8f0' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: '#1e293b', flex: 1 }}>
                  {i < 3 && <span style={{ color, marginRight: 4 }}>▶</span>}{z.district}
                </span>
                <span style={{ fontSize: 10, color: '#374151' }}>{z.province}</span>
                <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: color + '18', color, fontWeight: 700, border: `1px solid ${color}33` }}>{scoreToLabel(pct)}</span>
              </div>
              <div style={{ height: 3, background: '#f1f5f9', borderRadius: 2, marginTop: 6 }}>
                <div style={{ width: `${pct * 100}%`, height: '100%', background: color, borderRadius: 2 }} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 5, fontSize: 11, color: '#374151' }}>
                <span>เหตุ {z.count}</span>
                {z.totalDeaths > 0 && <span style={{ color: '#ef4444' }}>ดับ {z.totalDeaths}</span>}
                {z.totalInjured > 0 && <span style={{ color: '#f97316' }}>เจ็บ {z.totalInjured}</span>}
                <span style={{ marginLeft: 'auto' }}>{TYPE_TH[z.dominantType]}</span>
              </div>
              {isSel && (
                <div style={{ marginTop: 8, padding: '8px 10px', background: '#f8fafc', borderRadius: 6, fontSize: 11, border: '1px solid #e2e8f0' }}>
                  <div style={{ color: '#374151', fontWeight: 600, marginBottom: 4 }}>การประเมิน</div>
                  <div style={{ color: '#374151', lineHeight: 1.7 }}>
                    <div>• คะแนนภัย: <span style={{ color, fontWeight: 700 }}>{Math.round(pct * 100)}%</span></div>
                    <div>• รัศมีปฏิบัติการ: ~{z.spread < 1 ? '<1' : Math.round(z.spread)} กม.</div>
                    <div>• เหตุใน 6 เดือน: <span style={{ color: z.recentCount > 2 ? '#ef4444' : '#374151', fontWeight: z.recentCount > 2 ? 700 : 400 }}>{z.recentCount} ครั้ง</span></div>
                    <div>• ที่กบดาน: {z.hideoutLat.toFixed(4)}, {z.hideoutLng.toFixed(4)}</div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ padding: '10px 16px', borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
        <div style={{ fontSize: 11, color: '#374151', marginBottom: 8 }}>แนวโน้มรายเดือน (12 เดือนล่าสุด)</div>
        <ResponsiveContainer width="100%" height={100}>
          <BarChart data={data.monthlyTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fontSize: 9, fill: '#374151' }} tickFormatter={v => v.slice(5)} />
            <YAxis tick={{ fontSize: 9, fill: '#374151' }} />
            <Tooltip contentStyle={TT} labelStyle={{ color: '#374151' }} />
            <Bar dataKey="ยะลา" stackId="a" fill={PROV_COLOR.ยะลา} />
            <Bar dataKey="ปัตตานี" stackId="a" fill={PROV_COLOR.ปัตตานี} />
            <Bar dataKey="นราธิวาส" stackId="a" fill={PROV_COLOR.นราธิวาส} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 4 }}>
          {Object.entries(PROV_COLOR).map(([p, c]) => (
            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#374151' }}>
              <div style={{ width: 8, height: 8, borderRadius: 2, background: c }} />{p}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

// ---- Panel: เสาสัญญาณ ----
function CellPanel({ analysis, loading }) {
  if (loading) return <div style={{ padding: 24, textAlign: 'center', color: '#374151', fontSize: 13 }}>กำลังวิเคราะห์...</div>
  if (!analysis) return null

  const opEntries = Object.entries(analysis.opCoverage).sort((a, b) => b[1] - a[1])
  const totalOp = opEntries.reduce((s, [, v]) => s + v, 0)

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>

      {/* summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {[
          { label: 'เสาสัญญาณ', value: analysis.totalTowers.toLocaleString(), color: '#3b82f6', bg: '#eff6ff' },
          { label: 'จุดเกิดเหตุ', value: analysis.totalIncidents, color: '#374151', bg: '#f8fafc' },
          { label: 'ระยะเสาเฉลี่ย', value: `${analysis.avgNearestDist} กม.`, color: '#f97316', bg: '#fff7ed' },
          { label: 'Dead zone', value: `${analysis.deadZoneCount} จุด`, color: '#ef4444', bg: '#fef2f2' },
        ].map(c => (
          <div key={c.label} style={{ background: c.bg, borderRadius: 8, padding: '10px 12px', border: `1px solid ${c.color}22` }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: c.color }}>{c.value}</div>
            <div style={{ fontSize: 10, color: '#374151', marginTop: 2 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* operator coverage */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 8 }}>📡 Operator ใกล้จุดเกิดเหตุ</div>
        {opEntries.map(([op, count]) => {
          const pct = count / totalOp
          const color = OP_COLOR[op] || '#374151'
          return (
            <div key={op} style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                <span style={{ color, fontWeight: 600 }}>{op}</span>
                <span style={{ color: '#374151' }}>{count} เหตุ ({Math.round(pct * 100)}%)</span>
              </div>
              <div style={{ height: 6, background: '#f1f5f9', borderRadius: 3 }}>
                <div style={{ width: `${pct * 100}%`, height: '100%', background: color, borderRadius: 3 }} />
              </div>
            </div>
          )
        })}
      </div>

      {/* district stats */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 8 }}>📍 ความหนาแน่นสัญญาณรายอำเภอ</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr style={{ color: '#374151', borderBottom: '1px solid #f1f5f9' }}>
              <th style={{ textAlign: 'left', paddingBottom: 5, fontWeight: 600 }}>อำเภอ</th>
              <th style={{ textAlign: 'center', paddingBottom: 5, fontWeight: 600 }}>เหตุ</th>
              <th style={{ textAlign: 'center', paddingBottom: 5, fontWeight: 600 }}>เสาใกล้สุด</th>
              <th style={{ textAlign: 'center', paddingBottom: 5, fontWeight: 600 }}>เสาใน 2km</th>
            </tr>
          </thead>
          <tbody>
            {analysis.districtStats.map((d, i) => {
              const distColor = d.avgNearestDist > 3 ? '#ef4444' : d.avgNearestDist > 1.5 ? '#f97316' : '#16a34a'
              return (
                <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                  <td style={{ padding: '5px 0', color: '#1e293b', fontWeight: i < 3 ? 700 : 400 }}>{d.district}</td>
                  <td style={{ textAlign: 'center', color: '#374151' }}>{d.incidentCount}</td>
                  <td style={{ textAlign: 'center', color: distColor, fontWeight: 600 }}>{d.avgNearestDist} กม.</td>
                  <td style={{ textAlign: 'center', color: '#374151' }}>{d.avgTowers2km}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* dead zones */}
      {analysis.deadZones.length > 0 && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#ef4444', marginBottom: 8 }}>⚠️ Dead Zone — เกิดเหตุในพื้นที่สัญญาณอ่อน</div>
          <div style={{ fontSize: 10, color: '#374151', marginBottom: 8 }}>เหตุการณ์ที่ไม่มีเสาในรัศมี 3 กม. — อาจใช้วิธีจุดชนวนอื่น หรือวางแผนจากนอกพื้นที่</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {analysis.deadZones.slice(0, 8).map(d => (
              <div key={d.id} style={{ padding: '6px 8px', background: '#fff', borderRadius: 6, border: '1px solid #fecaca' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#1e293b', fontWeight: 600 }}>{d.district} · {d.province}</span>
                  <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 700 }}>{d.nearestDist} กม.</span>
                </div>
                <div style={{ fontSize: 10, color: '#374151', marginTop: 2 }}>
                  {new Date(d.date).toLocaleDateString('th-TH', { dateStyle: 'short' })} · {d.nearestOp || '-'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---- Main Component ----
export default function MovementAnalysis({ flyTo }) {
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('zones')
  const [panelOpen, setPanelOpen] = useState(true)
  const [showCells, setShowCells] = useState(false)
  const [cellTowers, setCellTowers] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [coordFlyTo, setCoordFlyTo] = useState(null)

  useEffect(() => {
    getMovement().then(d => { setData(d); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  // โหลด cell towers เมื่อเปิด toggle
  useEffect(() => {
    if (!showCells || cellTowers.length > 0) return
    getCellTowers().then(setCellTowers)
  }, [showCells])

  // โหลด analysis เมื่อสลับ tab
  useEffect(() => {
    if (activeTab !== 'cells' || analysis) return
    setAnalysisLoading(true)
    getCellAnalysis().then(d => { setAnalysis(d); setAnalysisLoading(false) }).catch(() => setAnalysisLoading(false))
  }, [activeTab])

  // flyTo จาก sidebar incident click — ใส่ timestamp เพื่อให้ trigger ซ้ำได้
  useEffect(() => {
    if (!flyTo?.lat) return
    setCoordFlyTo({ lat: flyTo.lat, lng: flyTo.lng, _t: Date.now() })
  }, [flyTo])

  const handleSelectZone = (z) => {
    const isSel = selected?.district === z.district && selected?.province === z.province
    setSelected(isSel ? null : z)
    if (!isSel) setCoordFlyTo({ lat: z.centLat, lng: z.centLng, _t: Date.now() })
  }

  if (loading) return <div style={{ color: '#374151', padding: 32, textAlign: 'center' }}>กำลังคำนวณ...</div>
  if (!data) return null

  const TABS = [
    { key: 'zones', label: '🗺 โซนปฏิบัติการ' },
    { key: 'cells', label: '📡 เสาสัญญาณ' }
  ]

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden', position: 'relative' }}>

      {/* left panel wrapper */}
      <div style={{ display: 'flex', flexShrink: 0, position: 'relative' }}>
      <div style={{ width: panelOpen ? 380 : 0, minWidth: panelOpen ? 380 : 0, background: '#ffffff', borderRight: panelOpen ? '1px solid #e2e8f0' : 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0, transition: 'width 0.25s ease, min-width 0.25s ease' }}>

        {/* header */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>ความเคลื่อนไหว BRN</div>
          <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>weighted centroid clustering · OpenCelliD</div>
        </div>

        {/* tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
              flex: 1, padding: '9px 0', border: 'none', cursor: 'pointer', fontSize: 12,
              background: activeTab === t.key ? '#ffffff' : 'transparent',
              color: activeTab === t.key ? '#1d4ed8' : '#374151',
              fontWeight: activeTab === t.key ? 700 : 400,
              borderBottom: activeTab === t.key ? '2px solid #3b82f6' : '2px solid transparent',
              transition: 'all 0.15s'
            }}>{t.label}</button>
          ))}
        </div>

        {/* legend (zones tab only) */}
        {activeTab === 'zones' && (
          <div style={{ padding: '6px 16px', borderBottom: '1px solid #f1f5f9', display: 'flex', gap: 12, flexWrap: 'wrap', background: '#fafafa' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#374151' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444' }} />ศูนย์ปฏิบัติการ
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#374151' }}>
              <div style={{ width: 9, height: 9, background: '#334155', border: '2px solid #ef4444', transform: 'rotate(45deg)' }} />ที่กบดาน (ประมาณ)
            </div>
          </div>
        )}

        {/* panel content */}
        {activeTab === 'zones'
          ? <ZonePanel data={data} selected={selected} onSelect={handleSelectZone} />
          : <CellPanel analysis={analysis} loading={analysisLoading} />
        }
      </div>

      {/* toggle button */}
      <button
        onClick={() => setPanelOpen(v => !v)}
        title={panelOpen ? 'ย่อ panel' : 'ขยาย panel'}
        style={{
          position: 'absolute', top: '50%', right: -18,
          transform: 'translateY(-50%)',
          zIndex: 1100, width: 18, height: 48,
          background: '#ffffff', border: '1px solid #e2e8f0',
          borderLeft: 'none', borderRadius: '0 6px 6px 0',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '2px 0 6px rgba(0,0,0,0.06)',
          color: '#374151', fontSize: 10, padding: 0
        }}
      >
        {panelOpen ? '‹' : '›'}
      </button>
      </div>{/* end left panel wrapper */}

      {/* map */}
      <div style={{ flex: 1, position: 'relative' }}>
        <MovementMap zones={data.zones} showCells={showCells} cellTowers={cellTowers} flyTo={coordFlyTo} />

        {/* cell tower toggle */}
        <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 1000 }}>
          <button onClick={() => setShowCells(v => !v)} style={{
            padding: '7px 13px', borderRadius: 8, border: '1px solid #e2e8f0',
            background: showCells ? '#eff6ff' : '#fff',
            color: showCells ? '#1d4ed8' : '#374151',
            fontWeight: showCells ? 700 : 400,
            fontSize: 12, cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
          }}>
            📡 {showCells ? 'ซ่อนเสาสัญญาณ' : 'แสดงเสาสัญญาณ'}
          </button>
        </div>

        {/* map legend */}
        {showCells && (
          <div style={{
            position: 'absolute', top: 50, right: 10, zIndex: 1000,
            background: 'rgba(255,255,255,0.95)', borderRadius: 8, padding: '8px 12px',
            fontSize: 11, border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
          }}>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: 6, fontSize: 10 }}>Operator</div>
            {Object.entries(OP_COLOR).filter((_, i) => i % 2 === 0).map(([op, c]) => (
              <div key={op} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#374151', marginBottom: 3 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />{op}
              </div>
            ))}
          </div>
        )}

        {/* info overlay */}
        <div style={{
          position: 'absolute', bottom: 10, right: 10, zIndex: 1000,
          background: 'rgba(255,255,255,0.95)', borderRadius: 8, padding: '8px 12px',
          fontSize: 11, color: '#374151', maxWidth: 200, lineHeight: 1.6,
          border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
        }}>
          <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: 4 }}>คำอธิบาย</div>
          <div>● ศูนย์กลางปฏิบัติการ</div>
          <div style={{ color: '#374151', fontSize: 10 }}>weighted centroid ของเหตุในโซน</div>
          <div style={{ marginTop: 4 }}>◆ ที่กบดาน (ประมาณ)</div>
          <div style={{ color: '#374151', fontSize: 10 }}>ขยับไปทางชายแดน/ป่า</div>
          <div style={{ marginTop: 4, color: '#374151' }}>- - ·  เส้นทางความเคลื่อนไหว</div>
        </div>
      </div>
    </div>
  )
}
