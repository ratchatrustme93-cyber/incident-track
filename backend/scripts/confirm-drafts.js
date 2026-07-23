require('dotenv').config({ path: require('path').join(__dirname, '../.env') })

const { PrismaClient } = require('@prisma/client')
const { extractDistrict, geocode } = require('./geocode')
const { notifyUpdate } = require('./notify')
const prisma = new PrismaClient()

const sleep = ms => new Promise(r => setTimeout(r, ms))

// หา draft ที่หาพิกัดระดับอำเภอได้ แล้ว auto-confirm
// อันไหน extract อำเภอไม่ได้ / geocode ไม่เจอ → ปล่อยเป็น draft ให้คนยืนยันเอง
async function run() {
  const drafts = await prisma.incident.findMany({
    where: { status: 'draft' },
    select: { id: true, province: true, district: true, description: true }
  })
  console.log(`🔎 พบ draft ทั้งหมด ${drafts.length} รายการ — เริ่ม geocode (1 req/วินาที ตาม Nominatim)...\n`)

  let confirmed = 0, kept = 0

  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i]
    const district = d.district || extractDistrict(d.description, d.province)

    if (!district) { kept++; continue }  // ไม่รู้อำเภอ → ยืนยันเองในแอป

    const geo = await geocode(district, d.province)
    await sleep(1100)

    if (geo.found && geo.lat && geo.lng) {
      await prisma.incident.update({
        where: { id: d.id },
        data: { lat: geo.lat, lng: geo.lng, district, status: 'confirmed' }
      })
      confirmed++
      if (confirmed % 20 === 0) console.log(`  ...auto-confirm แล้ว ${confirmed} รายการ`)
    } else {
      kept++  // geocode ไม่เจอ → ปล่อยไว้เป็น draft
    }
  }

  console.log(`\n✅ auto-confirm: ${confirmed} รายการ (ขึ้นแผนที่แล้ว)`)
  console.log(`🕓 คงเป็น draft (รอยืนยันเอง): ${kept} รายการ`)

  if (confirmed > 0) await notifyUpdate({ source: 'confirm-drafts', added: confirmed })
  await prisma.$disconnect()
}

run()
