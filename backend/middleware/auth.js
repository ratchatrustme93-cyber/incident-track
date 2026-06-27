const jwt = require('jsonwebtoken')
const SECRET = process.env.JWT_SECRET || 'incident-tracker-secret-2025'

function authMiddleware(req, res, next) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'กรุณา login ก่อน' })
  try {
    req.user = jwt.verify(header.slice(7), SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'token ไม่ถูกต้องหรือหมดอายุ' })
  }
}

module.exports = { authMiddleware, SECRET }
