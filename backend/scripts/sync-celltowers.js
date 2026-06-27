require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const fetch = require('node-fetch')

const prisma = new PrismaClient()
const KEY = process.env.OPENCELLID_KEY
const STEP = 0.015 // ~1.7km — ต่ำกว่า limit 4,000,000 m²

const OPERATOR = {
  '1': 'AIS', '15': 'AIS',
  '0': 'True', '4': 'True',
  '5': 'DTAC', '18': 'DTAC (NT)',
  '10': 'TOT', '47': 'NT', '3': 'True Move'
}
function getOperator(mnc) { return OPERATOR[String(mnc)] || `MNC-${mnc}` }

async function fetchBox(s, w) {
  const n = +(s + STEP).toFixed(6), e = +(w + STEP).toFixed(6)
  const url = `https://opencellid.org/cell/getInArea?key=${KEY}&BBOX=${s},${w},${n},${e}&format=json&limit=1000`
  const res = await fetch(url)
  if (!res.ok) return []
  const data = await res.json()
  if (data.error) return []
  return data.cells || []
}

async function main() {
  if (!KEY) { console.error('ไม่พบ OPENCELLID_KEY ใน .env'); process.exit(1) }

  // ดึง lat/lng จาก incident ทั้งหมด แล้วสร้าง unique grid boxes
  const incidents = await prisma.incident.findMany({
    where: { status: 'confirmed' },
    select: { lat: true, lng: true }
  })
  console.log(`📍 ใช้ ${incidents.length} จุดเกิดเหตุเป็นฐานค้นหา`)

  // สร้าง set ของ box origins (snap ลง grid STEP)
  const boxSet = new Set()
  for (const inc of incidents) {
    // ครอบรัศมี ~2.5km รอบจุดเกิดเหตุ
    for (let dlat = -1; dlat <= 1; dlat++) {
      for (let dlng = -1; dlng <= 1; dlng++) {
        const s = Math.floor((inc.lat + dlat * STEP) / STEP) * STEP
        const w = Math.floor((inc.lng + dlng * STEP) / STEP) * STEP
        boxSet.add(`${s.toFixed(4)},${w.toFixed(4)}`)
      }
    }
  }

  const boxes = [...boxSet]
  console.log(`🔲 จำนวน boxes ที่จะดึง: ${boxes.length}`)

  let totalAdded = 0, totalSkipped = 0, done = 0

  for (const key of boxes) {
    const [s, w] = key.split(',').map(Number)
    const cells = await fetchBox(s, w)

    for (const c of cells) {
      if (c.mcc !== 520) continue
      try {
        await prisma.cellTower.upsert({
          where: { cellId_mcc_mnc_lac: { cellId: c.cellid, mcc: c.mcc, mnc: c.mnc, lac: c.lac } },
          update: { lat: c.lat, lng: c.lon, range: c.range || 0, samples: c.samples || 0 },
          create: {
            cellId: c.cellid, mcc: c.mcc, mnc: c.mnc, lac: c.lac,
            lat: c.lat, lng: c.lon,
            range: c.range || 0, samples: c.samples || 0,
            operator: getOperator(c.mnc)
          }
        })
        totalAdded++
      } catch { totalSkipped++ }
    }

    done++
    if (done % 10 === 0) process.stdout.write(`\r  ⏳ ${done}/${boxes.length} boxes | เสา ${totalAdded} จุด`)
    await new Promise(r => setTimeout(r, 200)) // 5 req/sec
  }

  console.log(`\n✅ เสร็จ: เพิ่ม ${totalAdded} เสาสัญญาณ | ข้าม ${totalSkipped}`)
  await prisma.cellTower.count().then(n => console.log(`📊 รวมในฐานข้อมูล: ${n} เสา`))
  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
