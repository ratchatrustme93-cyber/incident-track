require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const https = require('https')
const { parseStringPromise } = require('xml2js')
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const QUERIES = [
  'ยะลา ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี ชายแดนใต้',
  'ปัตตานี ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี',
  'นราธิวาส ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี',
  'จชต ระเบิด OR ลอบยิง OR ก่อเหตุ',
  'ชายแดนใต้ ระเบิด OR ลอบยิง OR เพลิง',
  'BRN ยิง OR ระเบิด OR โจมตี',
  'โจรใต้ ยะลา OR ปัตตานี OR นราธิวาส'
]

const PROVINCE_KEYWORDS = { 'ยะลา': 'ยะลา', 'ปัตตานี': 'ปัตตานี', 'นราธิวาส': 'นราธิวาส' }
const TYPE_KEYWORDS = {
  'bomb':     ['ระเบิด', 'วางระเบิด', 'IED', 'ระเบิดแสวงเครื่อง'],
  'shooting': ['ลอบยิง', 'ยิง', 'ปืน'],
  'arson':    ['วางเพลิง', 'เพลิง', 'เผา'],
  'attack':   ['โจมตี', 'บุก', 'ซุ่ม', 'ปะทะ']
}
const PROVINCE_COORDS = {
  'ยะลา':     { lat: 6.5418, lng: 101.2804 },
  'ปัตตานี':  { lat: 6.8692, lng: 101.2501 },
  'นราธิวาส': { lat: 6.4255, lng: 101.8253 }
}

function detectProvince(text) {
  for (const [kw, prov] of Object.entries(PROVINCE_KEYWORDS)) {
    if (text.includes(kw)) return prov
  }
  return null
}
function detectType(text) {
  for (const [type, kws] of Object.entries(TYPE_KEYWORDS)) {
    if (kws.some(k => text.includes(k))) return type
  }
  return 'other'
}
function detectCasualties(text) {
  const m = text.match(/เสียชีวิต\s*(\d+)|ดับ\s*(\d+)|บาดเจ็บ\s*(\d+)/)
  return m ? parseInt(m[1] || m[2] || m[3]) || 0 : 0
}

function fetchRSS(query) {
  return new Promise((resolve, reject) => {
    const path = `/rss/search?q=${encodeURIComponent(query)}&hl=th&gl=TH&ceid=TH:th`
    https.get({ hostname: 'news.google.com', path, headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(data))
    }).on('error', reject)
  })
}

async function run() {
  console.log('📰 ดึงข้อมูลย้อนหลัง จชต. จาก Google News...\n')
  let total = 0

  for (const query of QUERIES) {
    try {
      const xml = await fetchRSS(query)
      const parsed = await parseStringPromise(xml, { explicitArray: false })
      const items = parsed?.rss?.channel?.item
      if (!items) { console.log(`  ⚠️  "${query}" → ไม่มีข้อมูล`); continue }

      const list = Array.isArray(items) ? items : [items]
      let added = 0

      for (const item of list) {
        const title = item.title || ''
        const desc = (item.description || '').replace(/<[^>]+>/g, '')
        const fullText = `${title} ${desc}`
        const link = item.link || item.guid || ''
        const pubDate = item.pubDate ? new Date(item.pubDate) : new Date()

        const province = detectProvince(fullText)
        if (!province) continue

        const existing = await prisma.incident.findFirst({ where: { sourceUrl: link } })
        if (existing) continue

        const coords = PROVINCE_COORDS[province]
        const casualties = detectCasualties(fullText)

        await prisma.incident.create({
          data: {
            date: pubDate,
            province,
            lat: coords.lat,
            lng: coords.lng,
            type: detectType(fullText),
            severity: casualties > 0 ? Math.min(5, casualties + 1) : 2,
            casualties,
            description: title.slice(0, 300),
            status: 'confirmed',
            sourceUrl: link
          }
        })
        added++
        total++
      }
      console.log(`  ✓ "${query}" → เพิ่ม ${added} รายการ`)
    } catch (err) {
      console.log(`  ✗ "${query}" → ${err.message}`)
    }
  }

  console.log(`\n✅ รวมเพิ่มทั้งหมด ${total} รายการ`)
  await prisma.$disconnect()
}

run()
