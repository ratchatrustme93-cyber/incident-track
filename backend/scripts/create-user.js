require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const bcrypt = require('bcryptjs')
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const [,, username, password] = process.argv
if (!username || !password) {
  console.log('วิธีใช้: node scripts/create-user.js <username> <password>')
  process.exit(1)
}

async function main() {
  const hash = await bcrypt.hash(password, 12)
  const user = await prisma.user.upsert({
    where: { username },
    update: { password: hash },
    create: { username, password: hash, role: 'officer' }
  })
  console.log(`✅ สร้าง user "${user.username}" (role: ${user.role}) สำเร็จ`)
  await prisma.$disconnect()
}

main()
