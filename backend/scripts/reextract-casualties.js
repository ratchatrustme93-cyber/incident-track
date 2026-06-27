require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

function detectDeaths(text) {
  if (!text) return null
  const patterns = [
    /(?:เสียชีวิต|ดับ|ตาย)\s*(\d+)\s*(?:ราย|นาย|คน)?/,
    /(\d+)\s*(?:ราย|นาย|คน)\s*(?:เสียชีวิต|ดับ|ตาย)/,
    /เสียชีวิต\s*จำนวน\s*(\d+)/
  ]
  for (const re of patterns) {
    const m = text.match(re)
    if (m) return parseInt(m[1] || m[2]) || 0
  }
  return null
}

function detectInjured(text) {
  if (!text) return null
  const patterns = [
    /(?:ได้รับบาดเจ็บสาหัส|บาดเจ็บสาหัส|ได้รับบาดเจ็บ|ผู้บาดเจ็บ|บาดเจ็บ|เจ็บสาหัส|สาหัส|เจ็บ)\s*(\d+)\s*(?:ราย|นาย|คน)?/,
    /(\d+)\s*(?:ราย|นาย|คน)\s*(?:บาดเจ็บ|สาหัส|เจ็บ)/,
    /บาดเจ็บ\s*จำนวน\s*(\d+)/
  ]
  for (const re of patterns) {
    const m = text.match(re)
    if (m) return parseInt(m[1] || m[2]) || 0
  }
  return null
}

async function main() {
  const incidents = await prisma.incident.findMany({
    where: { description: { not: null } }
  })

  console.log(`🔍 สแกน ${incidents.length} รายการ...`)
  let updated = 0

  for (const inc of incidents) {
    const extractedDeaths  = detectDeaths(inc.description)
    const extractedInjured = detectInjured(inc.description)

    // อัพเดตเฉพาะเมื่อ extract ได้ค่าใหม่ และค่าเดิมเป็น 0
    const newDeaths  = (extractedDeaths  !== null && inc.deaths  === 0) ? extractedDeaths  : inc.deaths
    const newInjured = (extractedInjured !== null && inc.injured === 0) ? extractedInjured : inc.injured

    if (newDeaths !== inc.deaths || newInjured !== inc.injured) {
      await prisma.incident.update({
        where: { id: inc.id },
        data: { deaths: newDeaths, injured: newInjured }
      })
      updated++
      console.log(
        `  #${inc.id} | เสียชีวิต ${inc.deaths}→${newDeaths} | บาดเจ็บ ${inc.injured}→${newInjured}` +
        ` | ${inc.description.slice(0, 60)}`
      )
    }
  }

  console.log(`\n✅ อัพเดต ${updated}/${incidents.length} รายการ`)
  await prisma.$disconnect()
}

main()
