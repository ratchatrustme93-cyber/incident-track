require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const https = require('https')
const { parseStringPromise } = require('xml2js')
const { PrismaClient } = require('@prisma/client')
const { extractDistrict, geocode } = require('./geocode')
const { notifyUpdate } = require('./notify')
const prisma = new PrismaClient()

const sleep = ms => new Promise(r => setTimeout(r, ms))

// Google News RSS — ค้นหาข่าว จชต.
const RSS_QUERIES = [
  'ยะลา ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี',
  'ปัตตานี ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี',
  'นราธิวาส ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี'
]

const PROVINCE_KEYWORDS = {
  'ยะลา': 'ยะลา',
  'ปัตตานี': 'ปัตตานี',
  'นราธิวาส': 'นราธิวาส'
}

const TYPE_KEYWORDS = {
  'bomb':     ['ระเบิด', 'วางระเบิด', '폭탄', 'IED', 'ระเบิดแสวงเครื่อง'],
  'shooting': ['ลอบยิง', 'ยิง', 'ปืน', 'สังหาร'],
  'arson':    ['วางเพลิง', 'เพลิง', 'เผา', 'ไฟไหม้'],
  'attack':   ['โจมตี', 'บุก', 'ซุ่ม', 'ปะทะ']
}

// พิกัดกลางจังหวัด (ใช้เป็น default ก่อน user ยืนยัน)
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
  for (const [type, keywords] of Object.entries(TYPE_KEYWORDS)) {
    if (keywords.some(k => text.includes(k))) return type
  }
  return 'other'
}

function detectDeaths(text) {
  const patterns = [
    /(?:เสียชีวิต|ดับ|ตาย)\s*(\d+)\s*(?:ราย|นาย|คน)?/,
    /(\d+)\s*(?:ราย|นาย|คน)\s*(?:เสียชีวิต|ดับ|ตาย)/,
    /เสียชีวิต\s*จำนวน\s*(\d+)/
  ]
  for (const re of patterns) {
    const m = text.match(re)
    if (m) return parseInt(m[1] || m[2]) || 0
  }
  return 0
}

function detectInjured(text) {
  const patterns = [
    /(?:ได้รับบาดเจ็บสาหัส|บาดเจ็บสาหัส|ได้รับบาดเจ็บ|ผู้บาดเจ็บ|บาดเจ็บ|เจ็บสาหัส|สาหัส|เจ็บ)\s*(\d+)\s*(?:ราย|นาย|คน)?/,
    /(\d+)\s*(?:ราย|นาย|คน)\s*(?:บาดเจ็บ|สาหัส|เจ็บ)/,
    /บาดเจ็บ\s*จำนวน\s*(\d+)/
  ]
  for (const re of patterns) {
    const m = text.match(re)
    if (m) return parseInt(m[1] || m[2]) || 0
  }
  return 0
}

function fetchRSS(query) {
  return new Promise((resolve, reject) => {
    const encoded = encodeURIComponent(query)
    const path = `/rss/search?q=${encoded}&hl=th&gl=TH&ceid=TH:th`
    const opts = {
      hostname: 'news.google.com', path, method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RSSBot/1.0)' }
    }
    https.get(opts, res => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(data))
    }).on('error', reject)
  })
}

async function sync() {
  console.log('📰 กำลังดึงข่าว จชต. จาก Google News...')
  let totalAdded = 0
  let totalConfirmed = 0
  let totalSkipped = 0
  const errors = []

  for (const query of RSS_QUERIES) {
    try {
      const xml = await fetchRSS(query)
      const parsed = await parseStringPromise(xml, { explicitArray: false })
      const items = parsed?.rss?.channel?.item
      if (!items) continue

      const list = Array.isArray(items) ? items : [items]
      console.log(`  🔍 "${query}" → ${list.length} ข่าว`)

      for (const item of list) {
        const title = item.title || ''
        const description = (item.description || '').replace(/<[^>]+>/g, '')
        const fullText = `${title} ${description}`
        const link = item.link || item.guid || ''
        const pubDate = item.pubDate ? new Date(item.pubDate) : new Date()

        const province = detectProvince(fullText)
        if (!province) { totalSkipped++; continue }

        const type = detectType(fullText)
        const deaths = detectDeaths(fullText)
        const injured = detectInjured(fullText)

        const existing = await prisma.incident.findFirst({ where: { sourceUrl: link } })
        if (existing) { totalSkipped++; continue }

        // auto-geocode: หาอำเภอจากเนื้อข่าว แล้วแปลงเป็นพิกัดจริง (Nominatim)
        // ถ้า geocode ระดับอำเภอสำเร็จ → auto-confirm ขึ้นแผนที่เลย
        // ถ้าไม่พบอำเภอ → ใช้พิกัดกลางจังหวัด + คงเป็น draft ให้คนยืนยันเอง
        const district = extractDistrict(fullText, province)
        let coords = PROVINCE_COORDS[province]
        let geocoded = false
        if (district) {
          const geo = await geocode(district, province)
          await sleep(1100)  // Nominatim policy: 1 req/sec
          if (geo.found && geo.lat && geo.lng) {
            coords = { lat: geo.lat, lng: geo.lng }
            geocoded = true
          }
        }

        await prisma.incident.create({
          data: {
            date: pubDate,
            province,
            district: district || null,
            lat: coords.lat,
            lng: coords.lng,
            type,
            severity: deaths > 0 ? Math.min(5, deaths + 2) : injured > 0 ? Math.min(4, injured + 1) : 2,
            deaths,
            injured,
            description: title.slice(0, 300),
            status: geocoded ? 'confirmed' : 'draft',
            sourceUrl: link
          }
        })
        totalAdded++
        if (geocoded) totalConfirmed++
      }
    } catch (err) {
      console.error(`  ⚠️  error ใน query "${query}":`, err.message)
      errors.push(err.message)
    }
  }

  const status = errors.length > 0 && totalAdded === 0 ? 'error' : errors.length > 0 ? 'partial' : 'success'
  const message = `เพิ่ม ${totalAdded} รายการ | ข้ามแล้ว ${totalSkipped} | ${errors.length > 0 ? 'ข้อผิดพลาด: ' + errors.join(', ') : 'สำเร็จ'}`

  await prisma.syncLog.create({
    data: { source: 'rss', status, added: totalAdded, skipped: totalSkipped, message }
  })

  const totalDraft = totalAdded - totalConfirmed
  console.log(`\n✅ เพิ่มข่าวใหม่ ${totalAdded} รายการ — auto-confirm ${totalConfirmed} (ขึ้นแผนที่แล้ว), รอยืนยัน ${totalDraft}`)
  if (totalDraft > 0) console.log('   → รายการที่หาอำเภอไม่ได้อยู่ใน tab "รอยืนยัน" ให้เพิ่มพิกัดเองครับ')
  if (totalAdded > 0) {
    await notifyUpdate({ source: 'rss', added: totalAdded, confirmed: totalConfirmed })  // เด้ง realtime หาทุก client
  }
  await prisma.$disconnect()
}

sync()
