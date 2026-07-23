require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const https = require('https')
const { PrismaClient } = require('@prisma/client')
const { notifyUpdate } = require('./notify')
const prisma = new PrismaClient()

const ACLED_EMAIL    = process.env.ACLED_EMAIL
const ACLED_PASSWORD = process.env.ACLED_PASSWORD

if (!ACLED_EMAIL || !ACLED_PASSWORD) {
  console.error('❌ กรุณาตั้งค่า ACLED_EMAIL และ ACLED_PASSWORD ใน .env')
  process.exit(1)
}

const TYPE_MAP = {
  'Explosions/Remote violence': 'bomb',
  'Battles': 'attack',
  'Violence against civilians': 'attack',
  'Riots': 'attack',
  'Protests': 'other',
  'Strategic developments': 'other'
}
const SUB_MAP = {
  'Shooting': 'shooting',
  'Armed clash': 'attack',
  'Attack': 'attack',
  'Grenade': 'bomb',
  'Suicide bomb': 'bomb',
  'Remote explosive/landmine/IED': 'bomb',
  'Arson/Fire': 'arson',
  'Looting/property destruction': 'arson'
}
const PROV_MAP = {
  'Yala': 'ยะลา', 'Pattani': 'ปัตตานี',
  'Narathiwat': 'นราธิวาส', 'Songkhla': 'สงขลา'
}
const TARGET = new Set(['Yala', 'Pattani', 'Narathiwat', 'Songkhla'])

function mapType(event, sub) {
  return SUB_MAP[sub] || TYPE_MAP[event] || 'other'
}
function mapSeverity(fatalities, event) {
  const f = parseInt(fatalities) || 0
  if (f >= 10) return 5
  if (f >= 5)  return 4
  if (f >= 2)  return 3
  if (f >= 1)  return 2
  if (event === 'Explosions/Remote violence') return 3
  return 1
}

// POST request helper
function post(url, body) {
  return new Promise((resolve, reject) => {
    const data = new URLSearchParams(body).toString()
    const u = new URL(url)
    const opts = {
      hostname: u.hostname, path: u.pathname, method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(data) }
    }
    const req = https.request(opts, res => {
      let body = ''
      res.on('data', c => body += c)
      res.on('end', () => { try { resolve(JSON.parse(body)) } catch (e) { reject(e) } })
    })
    req.on('error', reject)
    req.write(data)
    req.end()
  })
}

// GET request helper
function get(url, token) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const opts = {
      hostname: u.hostname, path: u.pathname + u.search, method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    }
    https.get(opts, res => {
      let body = ''
      res.on('data', c => body += c)
      res.on('end', () => { try { resolve(JSON.parse(body)) } catch (e) { reject(e) } })
    }).on('error', reject)
  })
}

async function getToken() {
  console.log('🔑 กำลังขอ token จาก ACLED...')
  const res = await post('https://acleddata.com/oauth/token', {
    username: ACLED_EMAIL,
    password: ACLED_PASSWORD,
    grant_type: 'password',
    client_id: 'acled',
    scope: 'authenticated'
  })
  if (!res.access_token) {
    console.error('❌ ขอ token ไม่สำเร็จ:', JSON.stringify(res))
    process.exit(1)
  }
  console.log('✅ ได้ token แล้ว')
  return res.access_token
}

function getLastSyncDate() {
  const fs = require('fs')
  const file = require('path').join(__dirname, '.last_sync')
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim()
  const d = new Date()
  d.setDate(d.getDate() - 30)
  return d.toISOString().slice(0, 10)
}

function saveLastSyncDate() {
  const fs = require('fs')
  fs.writeFileSync(require('path').join(__dirname, '.last_sync'), new Date().toISOString().slice(0, 10))
}

async function sync() {
  const token = await getToken()
  const fromDate = getLastSyncDate()
  const toDate = new Date().toISOString().slice(0, 10)

  console.log(`🔄 ดึงข้อมูลตั้งแต่ ${fromDate} ถึง ${toDate}...`)

  const params = new URLSearchParams({
    _format: 'json',
    country: 'Thailand',
    event_date: `${fromDate}|${toDate}`,
    event_date_where: 'BETWEEN',
    limit: '500'
  })
  const url = `https://acleddata.com/api/acled/read?${params}`

  let result
  try {
    result = await get(url, token)
  } catch (err) {
    console.error('❌ ดึงข้อมูลไม่ได้:', err.message)
    process.exit(1)
  }

  if (!result.data) {
    console.error('❌ ไม่มีข้อมูลในผลลัพธ์:', JSON.stringify(result).slice(0, 200))
    process.exit(1)
  }

  const events = result.data.filter(e => TARGET.has(e.admin1))
  console.log(`📋 พบ ${result.data.length} เหตุการณ์ทั้งไทย → กรองได้ ${events.length} จาก จชต.`)

  let added = 0, skipped = 0

  for (const e of events) {
    const lat = parseFloat(e.latitude)
    const lng = parseFloat(e.longitude)
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) { skipped++; continue }

    const acledId = parseInt(e.data_id || e.event_id_cnty)
    if (!acledId) { skipped++; continue }

    const date = new Date(`${e.event_date}T00:00:00`)

    try {
      await prisma.incident.upsert({
        where: { acledId },
        create: {
          acledId,
          date,
          province: PROV_MAP[e.admin1] || e.admin1,
          district: e.admin2 || null,
          lat, lng,
          type: mapType(e.event_type, e.sub_event_type),
          severity: mapSeverity(e.fatalities, e.event_type),
          casualties: parseInt(e.fatalities) || 0,
          description: (e.notes || '').slice(0, 500) || null
        },
        update: {
          casualties: parseInt(e.fatalities) || 0
        }
      })
      added++
    } catch { skipped++ }
  }

  saveLastSyncDate()
  console.log(`✅ เพิ่ม/อัปเดต ${added} รายการ, ข้าม ${skipped} รายการ`)
  console.log(`📅 next sync จะดึงตั้งแต่: ${toDate}`)
  if (added > 0) await notifyUpdate({ source: 'acled', added })  // เด้ง realtime หาทุก client
  await prisma.$disconnect()
}

sync()
