const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const { authMiddleware } = require('../middleware/auth')
const { addClient, broadcast } = require('../sse')
const prisma = new PrismaClient()

// SSE stream — client ต่อค้างไว้ แล้วรอรับแจ้งเตือนเมื่อข้อมูลเปลี่ยน (realtime)
router.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })
  res.write('retry: 5000\n\n')
  res.write('event: connected\ndata: {}\n\n')
  addClient(res)

  // heartbeat กัน connection ตายจาก proxy/timeout
  const hb = setInterval(() => res.write(': ping\n\n'), 25000)
  req.on('close', () => clearInterval(hb))
})

// internal — ให้ sync script (RSS/ACLED) แจ้งว่ามีข้อมูลใหม่ แล้ว broadcast ต่อ
// ป้องกันด้วย shared secret (JWT_SECRET) ไม่ให้เรียกจากภายนอก
router.post('/notify', (req, res) => {
  if (req.headers['x-sync-secret'] !== process.env.JWT_SECRET) {
    return res.status(401).json({ error: 'unauthorized' })
  }
  broadcast('incidents', { action: 'synced', ...req.body })
  res.json({ ok: true })
})

router.get('/', async (req, res) => {
  try {
    const { province, type, from, to, status } = req.query
    const where = {}
    if (province) where.province = province
    if (type) where.type = type
    if (status) where.status = status
    else where.status = 'confirmed'
    if (from || to) {
      where.date = {}
      if (from) where.date.gte = new Date(from)
      if (to) where.date.lte = new Date(to)
    }
    const incidents = await prisma.incident.findMany({ where, orderBy: { date: 'desc' } })
    res.json(incidents)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/stats', async (req, res) => {
  try {
    const { from, to } = req.query
    const where = { status: 'confirmed' }
    if (from || to) {
      where.date = {}
      if (from) where.date.gte = new Date(from)
      if (to) where.date.lte = new Date(to)
    }

    const [total, byProvince, byType, bySeverity, recent, totals] = await Promise.all([
      prisma.incident.count({ where }),
      prisma.incident.groupBy({ by: ['province'], where, _count: true }),
      prisma.incident.groupBy({ by: ['type'], where, _count: true }),
      prisma.incident.groupBy({ by: ['severity'], where, _count: true, orderBy: { severity: 'asc' } }),
      prisma.incident.findMany({ where, orderBy: { date: 'desc' }, take: 5 }),
      prisma.incident.aggregate({ where, _sum: { deaths: true, injured: true } })
    ])

    const allWithDate = await prisma.incident.findMany({
      where,
      select: { date: true, type: true, province: true }
    })

    res.json({
      total,
      totalDeaths: totals._sum.deaths || 0,
      totalInjured: totals._sum.injured || 0,
      byProvince, byType, bySeverity, recent, allWithDate
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/intel', async (req, res) => {
  try {
    const where = { status: 'confirmed' }

    const [byDistrict, tacticByProvince, hourly, deadliest, totals] = await Promise.all([
      prisma.incident.groupBy({
        by: ['province', 'district'],
        where: { ...where, district: { not: null } },
        _count: { id: true },
        _sum: { deaths: true, injured: true, severity: true },
        orderBy: { _count: { id: 'desc' } },
        take: 15
      }),
      prisma.incident.groupBy({
        by: ['province', 'type'],
        where,
        _count: { id: true },
        _sum: { deaths: true, injured: true },
        orderBy: { _count: { id: 'desc' } }
      }),
      prisma.incident.findMany({
        where,
        select: { date: true, severity: true }
      }),
      prisma.incident.findMany({
        where: { ...where, deaths: { gt: 0 } },
        select: { id: true, province: true, district: true, type: true, deaths: true, injured: true, description: true, date: true },
        orderBy: { deaths: 'desc' },
        take: 8
      }),
      prisma.incident.aggregate({ where, _sum: { deaths: true, injured: true }, _count: { id: true } })
    ])

    // สร้าง hourly distribution
    const hourDist = Array(24).fill(0)
    hourly.forEach(i => { hourDist[new Date(i.date).getHours()]++ })

    // หาช่วงเวลาอันตราย (top 3 ชั่วโมง)
    const peakHours = hourDist
      .map((count, h) => ({ h, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map(x => `${String(x.h).padStart(2,'0')}:00`)

    res.json({ byDistrict, tacticByProvince, hourDist, peakHours, deadliest, totals })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { date, province, district, subdistrict, lat, lng, type, severity, deaths, injured, description } = req.body
    const incident = await prisma.incident.create({
      data: {
        date: new Date(date),
        province, district, subdistrict,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        type,
        severity: parseInt(severity),
        deaths: parseInt(deaths) || 0,
        injured: parseInt(injured) || 0,
        description
      }
    })
    broadcast('incidents', { action: 'created', id: incident.id })
    res.status(201).json(incident)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { date, province, district, subdistrict, lat, lng, type, severity, deaths, injured, description } = req.body
    const incident = await prisma.incident.update({
      where: { id: parseInt(req.params.id) },
      data: {
        date: new Date(date),
        province, district, subdistrict,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        type,
        severity: parseInt(severity),
        deaths: parseInt(deaths) || 0,
        injured: parseInt(injured) || 0,
        description
      }
    })
    broadcast('incidents', { action: 'updated', id: incident.id })
    res.json(incident)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.get('/drafts', async (req, res) => {
  try {
    const drafts = await prisma.incident.findMany({
      where: { status: 'draft' },
      orderBy: { createdAt: 'desc' }
    })
    res.json(drafts)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/:id/confirm', authMiddleware, async (req, res) => {
  try {
    const { lat, lng, province, district, type, severity, deaths, injured, description } = req.body
    const incident = await prisma.incident.update({
      where: { id: parseInt(req.params.id) },
      data: {
        status: 'confirmed',
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        ...(province && { province }),
        ...(district && { district }),
        ...(type && { type }),
        ...(severity && { severity: parseInt(severity) }),
        ...(deaths !== undefined && { deaths: parseInt(deaths) || 0 }),
        ...(injured !== undefined && { injured: parseInt(injured) || 0 }),
        ...(description && { description })
      }
    })
    broadcast('incidents', { action: 'confirmed', id: incident.id })
    res.json(incident)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.get('/movement', async (req, res) => {
  try {
    const incidents = await prisma.incident.findMany({
      where: { status: 'confirmed' },
      select: { lat: true, lng: true, type: true, severity: true, deaths: true, injured: true, province: true, district: true, date: true }
    })

    // จัดกลุ่มตามอำเภอ
    const zoneMap = {}
    incidents.forEach(inc => {
      if (!inc.district) return  // ข้ามเหตุที่ไม่รู้อำเภอ
      const key = `${inc.province}||${inc.district}`
      if (!zoneMap[key]) zoneMap[key] = { province: inc.province, district: inc.district, incs: [] }
      zoneMap[key].incs.push(inc)
    })

    const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)

    const zones = Object.values(zoneMap).map(z => {
      const { province, district, incs } = z
      const count = incs.length

      // weighted centroid — น้ำหนักตามความรุนแรง
      let wSum = 0, wLat = 0, wLng = 0
      incs.forEach(i => {
        const w = i.severity + i.deaths * 3 + i.injured * 0.5 + 1
        wLat += i.lat * w; wLng += i.lng * w; wSum += w
      })
      const centLat = wLat / wSum
      const centLng = wLng / wSum

      const totalDeaths  = incs.reduce((s, i) => s + i.deaths,   0)
      const totalInjured = incs.reduce((s, i) => s + i.injured,  0)
      const avgSeverity  = incs.reduce((s, i) => s + i.severity, 0) / count
      const recentCount  = incs.filter(i => new Date(i.date) > sixMonthsAgo).length

      // คะแนนภัยคุกคาม
      const score = count * 2 + totalDeaths * 5 + totalInjured + avgSeverity * 3 + recentCount * 3

      const typeCount = {}
      incs.forEach(i => { typeCount[i.type] = (typeCount[i.type] || 0) + 1 })
      const dominantType = Object.entries(typeCount).sort((a, b) => b[1] - a[1])[0][0]

      // spread radius (km) — ระยะกระจายของเหตุในโซนนี้
      const spread = Math.sqrt(
        incs.reduce((s, i) => s + Math.pow(i.lat - centLat, 2) + Math.pow(i.lng - centLng, 2), 0) / count
      ) * 111

      // ที่กบดานโดยประมาณ — ขยับ centroid ไปทางชายแดน (ใต้-ตะวันออก)
      // BRN มักใช้พื้นที่ป่า/ภูเขาชายแดนไทย-มาเลย์
      const hideoutLat = centLat - 0.04
      const hideoutLng = centLng + 0.02

      return { province, district, count, totalDeaths, totalInjured,
        avgSeverity: +avgSeverity.toFixed(1), recentCount, dominantType,
        score: +score.toFixed(1), centLat, centLng, hideoutLat, hideoutLng,
        spread: +spread.toFixed(2) }
    }).filter(z => z.count >= 2).sort((a, b) => b.score - a.score)

    // monthly trend — ดูว่าความเคลื่อนไหวย้ายไปไหน
    const monthly = {}
    incidents.forEach(inc => {
      const m = new Date(inc.date).toISOString().slice(0, 7)
      if (!monthly[m]) monthly[m] = { ยะลา: 0, ปัตตานี: 0, นราธิวาส: 0 }
      if (monthly[m][inc.province] !== undefined) monthly[m][inc.province]++
    })
    const monthlyTrend = Object.entries(monthly).sort().slice(-12)
      .map(([month, counts]) => ({ month, ...counts }))

    res.json({ zones, monthlyTrend })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/logs', async (req, res) => {
  try {
    const logs = await prisma.syncLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50
    })
    res.json(logs)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/clusters', async (req, res) => {
  try {
    const incidents = await prisma.incident.findMany({
      where: { status: 'confirmed' },
      orderBy: { date: 'asc' }
    })

    function distKm(a, b) {
      const R = 6371
      const dLat = (b.lat - a.lat) * Math.PI / 180
      const dLng = (b.lng - a.lng) * Math.PI / 180
      const x = Math.sin(dLat / 2) ** 2 +
        Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2
      return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
    }

    const n = incidents.length
    // adjacency: index → list of connected indices
    const adj = Array.from({ length: n }, () => [])

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = incidents[i], b = incidents[j]
        const dist = distKm(a, b)
        const days = Math.abs(new Date(a.date) - new Date(b.date)) / 864e5

        // เกณฑ์เชื่อมโยง
        const sameType  = a.type === b.type && dist <= 20 && days <= 7   // เซลล์เดียวกัน
        const coordinated = dist <= 10 && days <= 3                        // โจมตีพร้อมกัน
        if (sameType || coordinated) {
          const conf = sameType ? 'high' : 'medium'
          adj[i].push({ to: j, dist: +dist.toFixed(2), days: +days.toFixed(1), conf })
          adj[j].push({ to: i, dist: +dist.toFixed(2), days: +days.toFixed(1), conf })
        }
      }
    }

    // BFS — หา connected components
    const visited = new Array(n).fill(false)
    const rawClusters = []
    for (let i = 0; i < n; i++) {
      if (visited[i] || adj[i].length === 0) continue
      const queue = [i], group = []
      visited[i] = true
      while (queue.length) {
        const cur = queue.shift()
        group.push(cur)
        for (const { to } of adj[cur]) {
          if (!visited[to]) { visited[to] = true; queue.push(to) }
        }
      }
      if (group.length >= 2) rawClusters.push(group)
    }

    // สร้าง cluster objects
    const clusters = rawClusters.map((idxs, ci) => {
      const incs = idxs.map(i => incidents[i]).sort((a, b) => new Date(b.date) - new Date(a.date))
      const totalDeaths = incs.reduce((s, i) => s + i.deaths, 0)
      const totalInjured = incs.reduce((s, i) => s + i.injured, 0)
      const typeCount = incs.reduce((acc, i) => { acc[i.type] = (acc[i.type] || 0) + 1; return acc }, {})
      const dominantType = Object.entries(typeCount).sort((a, b) => b[1] - a[1])[0][0]
      const provinces = [...new Set(incs.map(i => i.province))]
      const districts = [...new Set(incs.map(i => i.district).filter(Boolean))]
      const firstSeen = incs[incs.length - 1].date
      const lastSeen = incs[0].date
      const daysSinceActive = Math.floor((Date.now() - new Date(lastSeen)) / 864e5)

      // threat score: จำนวนเหตุ + ผู้เสียชีวิต + กิจกรรมล่าสุด
      const recentCount = incs.filter(i => (Date.now() - new Date(i.date)) / 864e5 <= 90).length
      const threatScore = incs.length * 2 + totalDeaths * 5 + totalInjured * 1 + recentCount * 3

      // หาจังหวัดที่มีเหตุมากสุดในกลุ่ม
      const provCount = incs.reduce((acc, i) => { acc[i.province] = (acc[i.province] || 0) + 1; return acc }, {})
      const dominantProvince = Object.entries(provCount).sort((a, b) => b[1] - a[1])[0][0]

      return {
        _dominantProvince: dominantProvince,
        count: incs.length,
        totalDeaths,
        totalInjured,
        dominantType,
        typeCount,
        provinces,
        districts: districts.slice(0, 5),
        firstSeen,
        lastSeen,
        daysSinceActive,
        recentCount,
        threatScore,
        incidents: incs.slice(0, 10)
      }
    }).sort((a, b) => b.threatScore - a.threatScore)

    // กำหนด ID แบบ ย./001 ป./001 น./001
    const PREFIX = { ยะลา: 'ย.', ปัตตานี: 'ป.', นราธิวาส: 'น.' }
    const provSeq = {}
    const finalClusters = clusters.map(c => {
      const prefix = PREFIX[c._dominantProvince] || 'จ.'
      provSeq[prefix] = (provSeq[prefix] || 0) + 1
      const cellId = `${prefix}${String(provSeq[prefix]).padStart(3, '0')}`
      const { _dominantProvince, ...rest } = c
      return { ...rest, cellId }
    })

    res.json({ total: finalClusters.length, clusters: finalClusters })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await prisma.incident.delete({ where: { id: parseInt(req.params.id) } })
    broadcast('incidents', { action: 'deleted', id: parseInt(req.params.id) })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

module.exports = router
