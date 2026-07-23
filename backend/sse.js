// Simple Server-Sent Events broadcaster
// เก็บ client ที่ต่ออยู่ทั้งหมด แล้ว broadcast แจ้งเตือนเมื่อข้อมูลเปลี่ยน
const clients = new Set()

function addClient(res) {
  clients.add(res)
  res.on('close', () => clients.delete(res))
}

// ส่ง event ไปหาทุก client ที่ต่ออยู่
function broadcast(event, data = {}) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
  for (const res of clients) {
    try {
      res.write(payload)
    } catch {
      clients.delete(res)
    }
  }
}

module.exports = { addClient, broadcast, clients }
