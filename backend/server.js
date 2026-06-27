require('dotenv').config()
const express = require('express')
const cors = require('cors')
const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/incidents', require('./routes/incidents'))
app.use('/api/auth', require('./routes/auth'))
app.use('/api/celltowers', require('./routes/celltowers'))

app.get('/health', (_, res) => res.json({ status: 'ok' }))

const PORT = process.env.PORT || 3005
const server = app.listen(PORT, () => console.log(`Incident Tracker API running on port ${PORT}`))

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const { execSync } = require('child_process')
    console.log(`⚠️  Port ${PORT} ถูกใช้งานอยู่ — กำลัง kill และ restart...`)
    try {
      execSync(`fuser -k ${PORT}/tcp`)
      setTimeout(() => server.listen(PORT), 500)
    } catch (e) {
      console.error('ไม่สามารถ kill process ได้:', e.message)
      process.exit(1)
    }
  } else {
    throw err
  }
})
