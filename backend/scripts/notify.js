require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const fetch = require('node-fetch')

// แจ้ง backend ให้ broadcast SSE ว่าข้อมูลเปลี่ยน (เรียกจาก sync script)
// ถ้า backend ไม่ได้รันอยู่ ก็แค่ข้ามไป ไม่ทำให้ sync ล้ม
async function notifyUpdate(payload = {}) {
  const port = process.env.PORT || 3005
  try {
    await fetch(`http://localhost:${port}/api/incidents/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sync-secret': process.env.JWT_SECRET || ''
      },
      body: JSON.stringify(payload)
    })
    console.log('  📡 แจ้ง realtime ให้ client ที่เปิดแอปอยู่แล้ว')
  } catch (e) {
    console.log('  (ข้าม realtime — backend อาจไม่ได้รันอยู่):', e.message)
  }
}

module.exports = { notifyUpdate }
