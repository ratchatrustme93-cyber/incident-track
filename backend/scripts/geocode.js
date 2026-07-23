require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const fetch = require('node-fetch')
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// พิกัดกลางจังหวัด (ที่ต้องการแทนที่)
const PROVINCE_CENTERS = [
  { lat: 6.5418, lng: 101.2804 }, // ยะลา
  { lat: 6.8692, lng: 101.2501 }, // ปัตตานี
  { lat: 6.4255, lng: 101.8253 }  // นราธิวาส
]

// อำเภอที่รู้จัก จชต. (fallback ถ้าดึงจากข้อความไม่ได้)
const KNOWN_DISTRICTS = {
  'ยะลา': ['เมือง','บันนังสตา','ธารโต','เบตง','กาบัง','รามัน','กรงปินัง','ยะหา'],
  'ปัตตานี': ['เมือง','โคกโพธิ์','หนองจิก','ปะนาเระ','มายอ','ทุ่งยางแดง','สายบุรี','ไม้แก่น','ยะรัง','ยะหริ่ง','แม่ลาน'],
  'นราธิวาส': ['เมือง','ตากใบ','บาเจาะ','ยี่งอ','ระแงะ','รือเสาะ','ศรีสาคร','แว้ง','สุคิริน','สุไหงโก-ลก','สุไหงปาดี','จะแนะ','เจาะไอร้อง']
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

function extractDistrict(text, province) {
  if (!text) return null

  // รูปแบบ: อ.ชื่อ, อำเภอชื่อ
  const patterns = [
    /อ\.([ก-๙a-zA-Z\-]+)/,
    /อำเภอ([ก-๙a-zA-Z\-]+)/,
    /ใน\s*อ\.([ก-๙a-zA-Z\-]+)/,
    /ที่\s*อ\.([ก-๙a-zA-Z\-]+)/
  ]

  for (const p of patterns) {
    const m = text.match(p)
    if (m) {
      const name = m[1].trim().replace(/[,.\s].*/, '')
      if (name.length > 1) return name
    }
  }

  // ค้นหาจากรายชื่ออำเภอที่รู้จัก
  const districts = KNOWN_DISTRICTS[province] || []
  for (const d of districts) {
    if (text.includes(d)) return d
  }

  return null
}

async function geocode(district, province) {
  const query = district
    ? `อำเภอ${district} จังหวัด${province} ประเทศไทย`
    : `จังหวัด${province} ประเทศไทย`

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=th`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'IncidentTracker/1.0 (security-research)' }
    })
    const data = await res.json()
    if (data?.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), found: true, query }
    }
  } catch (err) {
    console.error('  geocode error:', err.message)
  }
  return { lat: null, lng: null, found: false, query }
}

function isProvinceCenterCoord(lat, lng) {
  return PROVINCE_CENTERS.some(c =>
    Math.abs(c.lat - lat) < 0.0001 && Math.abs(c.lng - lng) < 0.0001
  )
}

async function run() {
  // ดึงเฉพาะ incident ที่ใช้พิกัดกลางจังหวัด
  const all = await prisma.incident.findMany({
    where: { status: 'confirmed' },
    select: { id: true, lat: true, lng: true, province: true, district: true, description: true }
  })

  const toFix = all.filter(i => isProvinceCenterCoord(i.lat, i.lng))
  console.log(`🗺️  พบ ${toFix.length} รายการที่ใช้พิกัดกลางจังหวัด จาก ${all.length} ทั้งหมด`)
  console.log('   เริ่ม geocoding (1 request/วินาที ตาม Nominatim policy)...\n')

  let updated = 0
  let fallback = 0
  let failed = 0

  for (let i = 0; i < toFix.length; i++) {
    const inc = toFix[i]
    const district = inc.district || extractDistrict(inc.description, inc.province)
    const { lat, lng, found, query } = await geocode(district, inc.province)

    if (found && lat && lng) {
      await prisma.incident.update({
        where: { id: inc.id },
        data: {
          lat,
          lng,
          ...(district && !inc.district ? { district } : {})
        }
      })
      if (district) {
        updated++
        if ((i + 1) % 20 === 0) console.log(`  [${i + 1}/${toFix.length}] อัพเดตแล้ว ${updated} รายการ...`)
      } else {
        fallback++ // geocode ได้แต่เป็นระดับจังหวัด
      }
    } else {
      failed++
    }

    // Nominatim กำหนด max 1 req/sec
    await sleep(1100)
  }

  console.log(`\n✅ geocode ระดับอำเภอ: ${updated} รายการ`)
  console.log(`⚠️  geocode ระดับจังหวัด (ไม่พบอำเภอ): ${fallback} รายการ`)
  console.log(`❌ ไม่สำเร็จ: ${failed} รายการ`)
  await prisma.$disconnect()
}

// export helper ให้สคริปต์อื่น (เช่น sync-rss) เรียกใช้ได้
module.exports = { extractDistrict, geocode, isProvinceCenterCoord, KNOWN_DISTRICTS }

// รัน batch เฉพาะตอนถูกเรียกตรง ๆ (node geocode.js) ไม่ใช่ตอน require
if (require.main === module) run()
