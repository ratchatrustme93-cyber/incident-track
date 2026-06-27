import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const TYPE_COLORS = {
  attack: '#ef4444', bomb: '#f97316', shooting: '#eab308', arson: '#a855f7', other: '#6b7280'
}
const TYPE_LABELS = {
  attack: 'โจมตี', bomb: 'ระเบิด', shooting: 'ลอบยิง', arson: 'เผา', other: 'อื่นๆ'
}

export default function MapView({ incidents, onMapClick, flyTo }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markersRef = useRef(new Map())
  const heatLayerRef = useRef(null)

  useEffect(() => {
    if (mapInstance.current) return
    mapInstance.current = L.map(mapRef.current, { center: [6.6, 101.5], zoom: 9, zoomControl: true, preferCanvas: true })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(mapInstance.current)
    if (onMapClick) {
      mapInstance.current.on('click', (e) => onMapClick(e.latlng.lat, e.latlng.lng))
    }
  }, [])

  useEffect(() => {
    if (!flyTo || !mapInstance.current) return
    mapInstance.current.flyTo([flyTo.lat, flyTo.lng], 14, { duration: 1.2 })
    const marker = markersRef.current.get(flyTo.id)
    if (marker) setTimeout(() => marker.openPopup(), 1300)
  }, [flyTo])

  useEffect(() => {
    if (!mapInstance.current) return
    markersRef.current.forEach(m => m.remove())
    markersRef.current = new Map()
    if (heatLayerRef.current) { heatLayerRef.current.remove(); heatLayerRef.current = null }
    if (!incidents?.length) return

    const heatPoints = incidents.map(inc => [inc.lat, inc.lng, inc.severity * 0.2])
    if (window.L?.heatLayer) {
      heatLayerRef.current = window.L.heatLayer(heatPoints, {
        radius: 35, blur: 25, maxZoom: 12, max: 1.0,
        gradient: { 0.2: 'blue', 0.5: 'yellow', 0.8: 'orange', 1.0: 'red' }
      }).addTo(mapInstance.current)
    }

    incidents.forEach(inc => {
      const color = TYPE_COLORS[inc.type] || TYPE_COLORS.other
      const dateStr = new Date(inc.date).toLocaleDateString('th-TH')
      const marker = L.circleMarker([inc.lat, inc.lng], {
        radius: 7, fillColor: color, fillOpacity: 1, color: '#ffffff', weight: 2
      })
        .bindPopup(`
          <div style="min-width:200px;font-family:sans-serif">
            <b style="color:${color};font-size:13px">${TYPE_LABELS[inc.type] || inc.type}</b>
            <div style="margin-top:4px;font-size:12px;color:#555">${dateStr}</div>
            <div style="font-size:12px;color:#333">${inc.province}${inc.district ? ' · ' + inc.district : ''}${inc.subdistrict ? ' · ' + inc.subdistrict : ''}</div>
            ${inc.description ? `<div style="margin-top:6px;font-size:12px;color:#444;border-top:1px solid #eee;padding-top:6px">${inc.description}</div>` : ''}
            <div style="margin-top:8px;border-top:1px solid #eee;padding-top:6px">
              <div style="font-size:12px;margin-bottom:4px">ความรุนแรง: ${'★'.repeat(inc.severity)}${'☆'.repeat(5 - inc.severity)}</div>
              <div style="display:flex;gap:12px;margin-top:4px">
                <div style="text-align:center;background:#fef2f2;border-radius:6px;padding:4px 10px;min-width:60px">
                  <div style="font-size:16px;font-weight:700;color:#ef4444">${inc.deaths || 0}</div>
                  <div style="font-size:10px;color:#ef4444">เสียชีวิต</div>
                </div>
                <div style="text-align:center;background:#fff7ed;border-radius:6px;padding:4px 10px;min-width:60px">
                  <div style="font-size:16px;font-weight:700;color:#f97316">${inc.injured || 0}</div>
                  <div style="font-size:10px;color:#f97316">บาดเจ็บ</div>
                </div>
              </div>
            </div>
          </div>
        `)
        .addTo(mapInstance.current)
      markersRef.current.set(inc.id, marker)
    })
  }, [incidents])

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={mapRef} style={{ height: '100%', width: '100%', borderRadius: '8px' }} />
      <div style={{
        position: 'absolute', bottom: 8, left: 8, zIndex: 1000,
        background: 'rgba(255,255,255,0.95)', borderRadius: 8, padding: '8px 12px',
        fontSize: 11, display: 'flex', flexDirection: 'column', gap: 4,
        border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.08)'
      }}>
        <div style={{ fontWeight: 700, color: '#374151', marginBottom: 2, fontSize: 10 }}>ประเภทเหตุ</div>
        {Object.entries(TYPE_LABELS).map(([k, v]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: TYPE_COLORS[k], flexShrink: 0 }} />
            <span>{v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
