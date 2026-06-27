import { useEffect, useState } from 'react'
import { getIntel, getSyncLogs } from '../api/incidents'

const TYPE_TH = { bomb: 'ระเบิด', shooting: 'ลอบยิง', attack: 'โจมตี', arson: 'เผา', other: 'อื่นๆ' }
const TYPE_COLOR = { bomb: '#f97316', shooting: '#eab308', attack: '#ef4444', arson: '#a855f7', other: '#6b7280' }
const TYPE_BG   = { bomb: '#fff7ed', shooting: '#fefce8', attack: '#fef2f2', arson: '#faf5ff', other: '#f9fafb' }
const CARD = { background: '#ffffff', borderRadius: 10, padding: '14px 16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }

function ThreatBadge({ score, max }) {
  const pct = score / max
  const color = pct > 0.7 ? '#ef4444' : pct > 0.4 ? '#f97316' : '#eab308'
  const bg    = pct > 0.7 ? '#fef2f2' : pct > 0.4 ? '#fff7ed' : '#fefce8'
  const label = pct > 0.7 ? 'สูงมาก' : pct > 0.4 ? 'สูง' : 'ปานกลาง'
  return (
    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: bg, color, border: `1px solid ${color}44`, fontWeight: 700 }}>
      {label}
    </span>
  )
}

function HourBar({ hourDist, peakHours }) {
  if (!hourDist?.length) return null
  const max = Math.max(...hourDist)
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 60 }}>
        {hourDist.map((count, h) => {
          const isPeak = peakHours?.includes(`${String(h).padStart(2,'0')}:00`)
          return (
            <div key={h} title={`${h}:00 — ${count} เหตุ`} style={{
              flex: 1, background: isPeak ? '#ef4444' : '#e2e8f0',
              height: max > 0 ? `${(count / max) * 100}%` : '4px',
              minHeight: 4, borderRadius: 2
            }} />
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 10, color: '#64748b' }}>
        <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
      </div>
      <div style={{ marginTop: 6, fontSize: 11, color: '#374151' }}>
        ⚠️ ช่วงอันตราย: <span style={{ color: '#ef4444', fontWeight: 700 }}>{peakHours?.join(', ')}</span>
      </div>
    </div>
  )
}

function SyncLogs({ logs }) {
  if (!logs?.length) return <div style={{ color: '#64748b', fontSize: 12 }}>ยังไม่มี log</div>
  const STATUS_COLOR = { success: '#16a34a', partial: '#d97706', error: '#ef4444' }
  const STATUS_BG    = { success: '#f0fdf4', partial: '#fffbeb', error: '#fef2f2' }
  const STATUS_TH    = { success: 'สำเร็จ', partial: 'บางส่วน', error: 'ผิดพลาด' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {logs.map(log => (
        <div key={log.id} style={{
          display: 'flex', gap: 10, alignItems: 'center',
          padding: '7px 10px', background: STATUS_BG[log.status] || '#f8fafc',
          borderRadius: 8, border: `1px solid ${STATUS_COLOR[log.status]}22`
        }}>
          <div style={{ minWidth: 110, fontSize: 11, color: '#64748b' }}>
            {new Date(log.createdAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}
          </div>
          <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 8, background: '#fff', color: STATUS_COLOR[log.status], border: `1px solid ${STATUS_COLOR[log.status]}44`, fontWeight: 700, flexShrink: 0 }}>
            {STATUS_TH[log.status]}
          </span>
          <span style={{ fontSize: 11, color: '#374151', minWidth: 48 }}>{log.source.toUpperCase()}</span>
          <span style={{ fontSize: 11, color: '#374151', flex: 1 }}>{log.message}</span>
        </div>
      ))}
    </div>
  )
}

export default function IntelAnalysis() {
  const [intel, setIntel] = useState(null)
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getIntel(), getSyncLogs()])
      .then(([d, l]) => { setIntel(d); setLogs(l); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) return <div style={{ color: '#64748b', padding: 32, textAlign: 'center' }}>กำลังวิเคราะห์...</div>
  if (!intel) return null

  const maxScore = intel.byDistrict?.[0]?._count?.id || 1
  const tacticMap = {}
  intel.tacticByProvince?.forEach(t => {
    if (!tacticMap[t.province]) tacticMap[t.province] = []
    tacticMap[t.province].push(t)
  })
  const dominantTactic = {}
  Object.entries(tacticMap).forEach(([prov, list]) => {
    dominantTactic[prov] = list.sort((a,b) => b._count.id - a._count.id)[0]
  })

  return (
    <div style={{ padding: 16, overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column', gap: 14, background: '#f8fafc' }}>

      {/* header */}
      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '12px 16px' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>🔍 การประเมินภัยคุกคาม BRN</div>
        <div style={{ fontSize: 11, color: '#3b82f6', marginTop: 2 }}>
          วิเคราะห์จาก {intel.totals?._count?.id} เหตุการณ์ · เสียชีวิตรวม {intel.totals?._sum?.deaths} · บาดเจ็บ {intel.totals?._sum?.injured} ราย
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

        {/* hotzone table */}
        <div style={CARD}>
          <div style={{ fontSize: 12, color: '#374151', marginBottom: 10, fontWeight: 700 }}>📍 โซนปฏิบัติการ (อำเภอ)</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ color: '#64748b', borderBottom: '1px solid #f1f5f9' }}>
                <th style={{ textAlign: 'left', paddingBottom: 6, fontWeight: 500 }}>อำเภอ</th>
                <th style={{ textAlign: 'left', paddingBottom: 6, fontWeight: 500 }}>จังหวัด</th>
                <th style={{ textAlign: 'center', paddingBottom: 6, fontWeight: 500 }}>เหตุ</th>
                <th style={{ textAlign: 'center', paddingBottom: 6, fontWeight: 500 }}>ดับ</th>
                <th style={{ textAlign: 'center', paddingBottom: 6, fontWeight: 500 }}>เจ็บ</th>
                <th style={{ textAlign: 'right', paddingBottom: 6, fontWeight: 500 }}>ระดับ</th>
              </tr>
            </thead>
            <tbody>
              {intel.byDistrict?.map((d, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                  <td style={{ padding: '6px 0', color: '#1e293b', fontWeight: i < 3 ? 700 : 400 }}>
                    {i < 3 && <span style={{ color: '#ef4444', marginRight: 4 }}>▶</span>}
                    {d.district}
                  </td>
                  <td style={{ padding: '6px 4px', color: '#64748b', fontSize: 11 }}>{d.province}</td>
                  <td style={{ textAlign: 'center', color: '#f59e0b', fontWeight: 600 }}>{d._count.id}</td>
                  <td style={{ textAlign: 'center', color: d._sum.deaths > 0 ? '#ef4444' : '#cbd5e1', fontWeight: d._sum.deaths > 0 ? 700 : 400 }}>{d._sum.deaths}</td>
                  <td style={{ textAlign: 'center', color: d._sum.injured > 0 ? '#f97316' : '#cbd5e1' }}>{d._sum.injured}</td>
                  <td style={{ textAlign: 'right' }}>
                    <ThreatBadge score={d._count.id} max={maxScore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* tactic by province */}
          <div style={CARD}>
            <div style={{ fontSize: 12, color: '#374151', marginBottom: 10, fontWeight: 700 }}>⚔️ ยุทธวิธีต่อจังหวัด</div>
            {['ยะลา', 'ปัตตานี', 'นราธิวาส'].map(prov => {
              const list = tacticMap[prov] || []
              const total = list.reduce((s, t) => s + t._count.id, 0)
              return (
                <div key={prov} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>{prov} ({total} เหตุ)</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {list.sort((a,b) => b._count.id - a._count.id).map(t => (
                      <div key={t.type} style={{
                        display: 'flex', alignItems: 'center', gap: 4,
                        background: TYPE_BG[t.type], border: `1px solid ${TYPE_COLOR[t.type]}33`,
                        borderRadius: 8, padding: '3px 10px', fontSize: 11
                      }}>
                        <span style={{ color: TYPE_COLOR[t.type], fontWeight: 700 }}>{TYPE_TH[t.type]}</span>
                        <span style={{ color: '#64748b' }}>{t._count.id}</span>
                        {t._sum.deaths > 0 && <span style={{ color: '#ef4444', fontSize: 10 }}>💀{t._sum.deaths}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          {/* hourly pattern */}
          <div style={CARD}>
            <div style={{ fontSize: 12, color: '#374151', marginBottom: 10, fontWeight: 700 }}>🕐 รูปแบบเวลาก่อเหตุ</div>
            <HourBar hourDist={intel.hourDist} peakHours={intel.peakHours} />
          </div>
        </div>
      </div>

      {/* deadliest */}
      <div style={CARD}>
        <div style={{ fontSize: 12, color: '#374151', marginBottom: 10, fontWeight: 700 }}>💀 เหตุการณ์สูญเสียสูงสุด</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {intel.deadliest?.map((inc, i) => (
            <div key={inc.id} style={{
              display: 'flex', gap: 10, alignItems: 'flex-start',
              padding: '8px 10px', background: '#f8fafc', borderRadius: 8,
              borderLeft: `3px solid ${TYPE_COLOR[inc.type] || '#6b7280'}`
            }}>
              <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#ef4444', flexShrink: 0, fontWeight: 700, border: '1px solid #fecaca' }}>
                {i + 1}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inc.description}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 4, fontSize: 11, flexWrap: 'wrap' }}>
                  <span style={{ color: '#64748b' }}>{inc.province}{inc.district ? ` · ${inc.district}` : ''}</span>
                  <span style={{ color: '#64748b' }}>{new Date(inc.date).toLocaleDateString('th-TH', { dateStyle: 'short' })}</span>
                  <span style={{ color: '#ef4444', fontWeight: 700, background: '#fef2f2', padding: '1px 6px', borderRadius: 6 }}>ดับ {inc.deaths}</span>
                  {inc.injured > 0 && <span style={{ color: '#f97316', background: '#fff7ed', padding: '1px 6px', borderRadius: 6 }}>เจ็บ {inc.injured}</span>}
                  <span style={{ color: TYPE_COLOR[inc.type], background: TYPE_BG[inc.type], padding: '1px 7px', borderRadius: 8, fontSize: 10, border: `1px solid ${TYPE_COLOR[inc.type]}33` }}>{TYPE_TH[inc.type]}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* tactical assessment */}
      <div style={{ ...CARD, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
        <div style={{ fontSize: 12, color: '#1d4ed8', marginBottom: 8, fontWeight: 700 }}>📋 การประเมินเชิงยุทธวิธี</div>
        <div style={{ fontSize: 12, color: '#374151', lineHeight: 1.9 }}>
          {(() => {
            const top3 = intel.byDistrict?.slice(0,3).map(d => `${d.district} (${d._count.id} เหตุ)`).join(', ')
            const domYala    = dominantTactic['ยะลา']
            const domPattani = dominantTactic['ปัตตานี']
            const domNara    = dominantTactic['นราธิวาส']
            return (
              <>
                <p style={{margin:'0 0 4px'}}>• โซนเข้มข้นที่สุด: <span style={{ color: '#d97706', fontWeight: 600 }}>{top3}</span></p>
                {domYala    && <p style={{margin:'0 0 4px'}}>• ยะลา: ใช้ <span style={{ color: TYPE_COLOR[domYala.type], fontWeight:600 }}>{TYPE_TH[domYala.type]}</span> เป็นหลัก ({domYala._count.id} ครั้ง) — บ่งชี้ฐานปฏิบัติการในพื้นที่ภูเขา/ป่า</p>}
                {domPattani && <p style={{margin:'0 0 4px'}}>• ปัตตานี: ใช้ <span style={{ color: TYPE_COLOR[domPattani.type], fontWeight:600 }}>{TYPE_TH[domPattani.type]}</span> เป็นหลัก ({domPattani._count.id} ครั้ง) — มุ่งเป้าเส้นทางคมนาคมสายหลัก</p>}
                {domNara    && <p style={{margin:'0 0 4px'}}>• นราธิวาส: ใช้ <span style={{ color: TYPE_COLOR[domNara.type], fontWeight:600 }}>{TYPE_TH[domNara.type]}</span> เป็นหลัก ({domNara._count.id} ครั้ง) — เซลล์ปฏิบัติการอิสระ</p>}
                {intel.peakHours && <p style={{margin:0}}>• ช่วงอันตราย: <span style={{ color: '#ef4444', fontWeight: 600 }}>{intel.peakHours.join(', ')}</span> น.</p>}
              </>
            )
          })()}
        </div>
      </div>

      {/* sync log */}
      <div style={CARD}>
        <div style={{ fontSize: 12, color: '#374151', marginBottom: 10, fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>📡 ประวัติการซิงก์ข้อมูล</span>
          <span style={{ fontSize: 10, color: '#cbd5e1' }}>อัพเดตอัตโนมัติทุกวัน 07:00 น.</span>
        </div>
        <SyncLogs logs={logs} />
      </div>
    </div>
  )
}
