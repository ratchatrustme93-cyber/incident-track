require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const fs = require('fs')
const path = require('path')
const { parse } = require('csv-parse')
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// ACLED EVENT_TYPE → ประเภทของเรา
const EVENT_TYPE_MAP = {
  'Explosions/Remote violence': 'bomb',
  'Battles': 'attack',
  'Violence against civilians': 'attack',
  'Riots': 'attack',
  'Protests': 'other',
  'Strategic developments': 'other'
}

// ACLED SUB_EVENT_TYPE → override ถ้าตรงกว่า
const SUB_EVENT_MAP = {
  'Shooting': 'shooting',
  'Armed clash': 'attack',
  'Attack': 'attack',
  'Grenade': 'bomb',
  'Suicide bomb': 'bomb',
  'Remote explosive/landmine/IED': 'bomb',
  'Shelling/artillery/missile attack': 'bomb',
  'Abduction/forced disappearance': 'attack',
  'Looting/property destruction': 'arson',
  'Arson': 'arson',
  'Peaceful protest': 'other',
  'Excessive force against protesters': 'attack'
}

// ชื่อจังหวัด ACLED → ภาษาไทย
const PROVINCE_MAP = {
  'Yala': 'ยะลา',
  'Pattani': 'ปัตตานี',
  'Narathiwat': 'นราธิวาส',
  'Songkhla': 'สงขลา'
}

// จังหวัดที่ต้องการนำเข้า (กรอง)
const TARGET_PROVINCES = new Set(['Yala', 'Pattani', 'Narathiwat', 'Songkhla'])

function mapType(eventType, subEventType) {
  if (subEventType && SUB_EVENT_MAP[subEventType]) return SUB_EVENT_MAP[subEventType]
  return EVENT_TYPE_MAP[eventType] || 'other'
}

function mapSeverity(fatalities, eventType) {
  const f = parseInt(fatalities) || 0
  if (f >= 10) return 5
  if (f >= 5) return 4
  if (f >= 2) return 3
  if (f >= 1) return 2
  if (eventType === 'Explosions/Remote violence') return 3
  return 1
}

async function importCSV(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ไม่พบไฟล์: ${filePath}`)
    console.error(`   วางไฟล์ CSV จาก ACLED แล้วรัน: node scripts/import-acled.js <path/to/file.csv>`)
    process.exit(1)
  }

  const records = []
  const parser = fs.createReadStream(filePath).pipe(
    parse({ columns: true, skip_empty_lines: true, trim: true })
  )

  for await (const row of parser) {
    const province = row['ADMIN1'] || row['admin1'] || ''
    if (!TARGET_PROVINCES.has(province)) continue

    const lat = parseFloat(row['LATITUDE'] || row['latitude'])
    const lng = parseFloat(row['LONGITUDE'] || row['longitude'])
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) continue

    const dateRaw = row['EVENT_DATE'] || row['event_date'] || ''
    const date = new Date(dateRaw)
    if (isNaN(date.getTime())) continue

    const eventType = row['EVENT_TYPE'] || row['event_type'] || ''
    const subEventType = row['SUB_EVENT_TYPE'] || row['sub_event_type'] || ''
    const fatalities = row['FATALITIES'] || row['fatalities'] || 0
    const notes = row['NOTES'] || row['notes'] || ''
    const district = row['ADMIN2'] || row['admin2'] || ''

    records.push({
      date,
      province: PROVINCE_MAP[province] || province,
      district,
      lat,
      lng,
      type: mapType(eventType, subEventType),
      severity: mapSeverity(fatalities, eventType),
      casualties: parseInt(fatalities) || 0,
      description: notes.slice(0, 500)
    })
  }

  if (!records.length) {
    console.log('⚠️  ไม่พบข้อมูลจาก จชต. ในไฟล์นี้ — ตรวจสอบว่ากรองถูก Country/Region หรือยัง')
    process.exit(0)
  }

  console.log(`📋 พบ ${records.length} เหตุการณ์ กำลังนำเข้า...`)

  let imported = 0
  let skipped = 0

  for (const rec of records) {
    try {
      await prisma.incident.create({ data: rec })
      imported++
    } catch {
      skipped++
    }
  }

  console.log(`✅ นำเข้าสำเร็จ ${imported} รายการ`)
  if (skipped) console.log(`⚠️  ข้าม ${skipped} รายการ (ข้อมูลไม่ครบ)`)
  await prisma.$disconnect()
}

const file = process.argv[2]
if (!file) {
  console.log('วิธีใช้: node scripts/import-acled.js <path/to/acled.csv>')
  console.log('ตัวอย่าง: node scripts/import-acled.js ~/Downloads/Thailand_ACLED.csv')
  process.exit(0)
}

importCSV(path.resolve(file))
