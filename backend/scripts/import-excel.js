require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const fs = require('fs')
const path = require('path')
const XLSX = require('xlsx')
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// รองรับทั้ง Excel (.xlsx/.xls) และ CSV
// คอลัมน์ที่ต้องมี (ชื่อตาม template):
//   วันที่, เวลา, จังหวัด, อำเภอ, ตำบล, Lat, Lng,
//   ประเภท, ความรุนแรง, ผู้บาดเจ็บ, รายละเอียด

const TYPE_MAP = {
  'โจมตี': 'attack', 'attack': 'attack',
  'ระเบิด': 'bomb',  'bomb': 'bomb',
  'ลอบยิง': 'shooting', 'shooting': 'shooting',
  'เผา': 'arson',   'arson': 'arson',
  'อื่นๆ': 'other', 'other': 'other'
}

function parseDate(dateVal, timeVal) {
  if (!dateVal) return null
  // Excel date serial number
  if (typeof dateVal === 'number') {
    const d = XLSX.SSF.parse_date_code(dateVal)
    const dt = new Date(d.y, d.m - 1, d.d,
      timeVal ? Math.floor(timeVal * 24) : 0,
      timeVal ? Math.round((timeVal * 24 % 1) * 60) : 0)
    return dt
  }
  const dateStr = String(dateVal).trim()
  const timeStr = timeVal ? String(timeVal).trim() : '00:00'
  // ISO format: "2025-06-02T08:30:00" — always valid
  const iso = `${dateStr}T${timeStr.length === 5 ? timeStr : timeStr.slice(0, 5)}:00`
  const d = new Date(iso)
  return isNaN(d.getTime()) ? null : d
}

async function importFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ไม่พบไฟล์: ${filePath}`)
    process.exit(1)
  }

  const wb = XLSX.readFile(filePath)
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })

  if (!rows.length) {
    console.log('⚠️  ไม่พบข้อมูลในไฟล์')
    process.exit(0)
  }

  console.log(`📋 พบ ${rows.length} แถว กำลังนำเข้า...`)

  let imported = 0
  let skipped = 0
  const errors = []

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const rowNum = i + 2

    const date = parseDate(row['วันที่'] || row['date'], row['เวลา'] || row['time'])
    const lat = parseFloat(row['Lat'] || row['lat'] || row['latitude'])
    const lng = parseFloat(row['Lng'] || row['lng'] || row['longitude'])
    const province = String(row['จังหวัด'] || row['province'] || '').trim()
    const typeRaw = String(row['ประเภท'] || row['type'] || '').trim()
    const type = TYPE_MAP[typeRaw] || 'other'

    if (!date || isNaN(date.getTime())) { errors.push(`แถว ${rowNum}: วันที่ไม่ถูกต้อง`); skipped++; continue }
    if (!lat || isNaN(lat)) { errors.push(`แถว ${rowNum}: Lat ไม่ถูกต้อง`); skipped++; continue }
    if (!lng || isNaN(lng)) { errors.push(`แถว ${rowNum}: Lng ไม่ถูกต้อง`); skipped++; continue }
    if (!province) { errors.push(`แถว ${rowNum}: ไม่มีจังหวัด`); skipped++; continue }

    try {
      await prisma.incident.create({
        data: {
          date,
          province,
          district: String(row['อำเภอ'] || row['district'] || '').trim() || null,
          subdistrict: String(row['ตำบล'] || row['subdistrict'] || '').trim() || null,
          lat,
          lng,
          type,
          severity: Math.min(5, Math.max(1, parseInt(row['ความรุนแรง'] || row['severity']) || 1)),
          casualties: parseInt(row['ผู้บาดเจ็บ'] || row['casualties']) || 0,
          description: String(row['รายละเอียด'] || row['description'] || '').slice(0, 500) || null
        }
      })
      imported++
    } catch (err) {
      errors.push(`แถว ${rowNum}: ${err.message}`)
      skipped++
    }
  }

  console.log(`✅ นำเข้าสำเร็จ ${imported} รายการ`)
  if (skipped) {
    console.log(`⚠️  ข้าม ${skipped} รายการ:`)
    errors.forEach(e => console.log(`   - ${e}`))
  }
  await prisma.$disconnect()
}

const file = process.argv[2]
if (!file) {
  console.log('วิธีใช้: node scripts/import-excel.js <path/to/file.xlsx|.csv>')
  console.log('ตัวอย่าง: node scripts/import-excel.js ~/Downloads/incidents.xlsx')
  process.exit(0)
}

importFile(path.resolve(file))
