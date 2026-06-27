require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const fs = require('fs')
const path = require('path')
const { parse } = require('csv-parse/sync')
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const TYPE_MAP = {
  'โจมตี': 'attack', 'attack': 'attack',
  'ระเบิด': 'bomb',  'bomb': 'bomb',
  'ลอบยิง': 'shooting', 'shooting': 'shooting',
  'เผา': 'arson',   'arson': 'arson',
  'อื่นๆ': 'other', 'other': 'other'
}

async function importCSV(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ไม่พบไฟล์: ${filePath}`)
    process.exit(1)
  }

  const content = fs.readFileSync(filePath, 'utf8')
  const rows = parse(content, { columns: true, skip_empty_lines: true, trim: true })

  console.log(`📋 พบ ${rows.length} แถว กำลังนำเข้า...`)

  let imported = 0
  let skipped = 0
  const errors = []

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const rowNum = i + 2

    const dateStr = row['วันที่'] || row['date'] || ''
    const timeStr = row['เวลา'] || row['time'] || '00:00'
    const iso = `${dateStr.trim()}T${timeStr.trim()}:00`
    const date = new Date(iso)

    const lat = parseFloat(row['Lat'] || row['lat'])
    const lng = parseFloat(row['Lng'] || row['lng'])
    const province = (row['จังหวัด'] || row['province'] || '').trim()
    const typeRaw = (row['ประเภท'] || row['type'] || '').trim()

    if (isNaN(date.getTime())) { errors.push(`แถว ${rowNum}: วันที่ไม่ถูกต้อง "${dateStr}"`); skipped++; continue }
    if (isNaN(lat)) { errors.push(`แถว ${rowNum}: Lat ไม่ถูกต้อง`); skipped++; continue }
    if (isNaN(lng)) { errors.push(`แถว ${rowNum}: Lng ไม่ถูกต้อง`); skipped++; continue }
    if (!province) { errors.push(`แถว ${rowNum}: ไม่มีจังหวัด`); skipped++; continue }

    try {
      await prisma.incident.create({
        data: {
          date,
          province,
          district: (row['อำเภอ'] || row['district'] || '').trim() || null,
          subdistrict: (row['ตำบล'] || row['subdistrict'] || '').trim() || null,
          lat,
          lng,
          type: TYPE_MAP[typeRaw] || 'other',
          severity: Math.min(5, Math.max(1, parseInt(row['ความรุนแรง'] || row['severity']) || 1)),
          casualties: parseInt(row['ผู้บาดเจ็บ'] || row['casualties']) || 0,
          description: (row['รายละเอียด'] || row['description'] || '').slice(0, 500) || null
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
  console.log('วิธีใช้: node scripts/import-csv.js <path/to/file.csv>')
  process.exit(0)
}

importCSV(path.resolve(file))
