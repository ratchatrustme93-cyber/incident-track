const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

function distKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// GET /api/celltowers
router.get('/', async (req, res) => {
  try {
    const towers = await prisma.cellTower.findMany({
      where: { lat: { gte: 5.5, lte: 7.2 }, lng: { gte: 100.5, lte: 102.5 } },
      select: { id: true, lat: true, lng: true, operator: true, range: true, samples: true, cellId: true }
    })
    res.json(towers)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/celltowers/analysis
router.get('/analysis', async (req, res) => {
  try {
    const [incidents, towers] = await Promise.all([
      prisma.incident.findMany({
        where: { status: 'confirmed' },
        select: { id: true, lat: true, lng: true, province: true, district: true, type: true, deaths: true, injured: true, date: true, description: true }
      }),
      prisma.cellTower.findMany({
        select: { id: true, lat: true, lng: true, operator: true, range: true, cellId: true }
      })
    ])

    // คำนวณเสาใกล้สุดและจำนวนเสาในรัศมี 2km ต่อเหตุการณ์
    const analyzed = incidents.map(inc => {
      let nearestDist = Infinity
      let nearestOp = null
      let towersIn2km = 0
      const opCount = {}

      for (const t of towers) {
        const d = distKm(inc.lat, inc.lng, t.lat, t.lng)
        if (d < nearestDist) { nearestDist = d; nearestOp = t.operator }
        if (d <= 2) {
          towersIn2km++
          opCount[t.operator] = (opCount[t.operator] || 0) + 1
        }
      }

      const dominantOp = Object.entries(opCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null
      return {
        ...inc,
        nearestDist: Math.round(nearestDist * 100) / 100,
        nearestOp,
        towersIn2km,
        dominantOp
      }
    })

    // Dead zones: เหตุการณ์ที่ไม่มีเสาในรัศมี 3km
    const deadZones = analyzed
      .filter(i => i.nearestDist > 3)
      .sort((a, b) => b.nearestDist - a.nearestDist)
      .slice(0, 15)

    // operator ที่ใกล้จุดเกิดเหตุบ่อยที่สุด
    const opCoverage = {}
    analyzed.forEach(i => {
      if (i.nearestOp) opCoverage[i.nearestOp] = (opCoverage[i.nearestOp] || 0) + 1
    })

    // สถิติรายอำเภอ
    const districtMap = {}
    analyzed.forEach(i => {
      const key = `${i.province}__${i.district || 'ไม่ทราบ'}`
      if (!districtMap[key]) districtMap[key] = { province: i.province, district: i.district || 'ไม่ทราบ', items: [] }
      districtMap[key].items.push(i)
    })
    const districtStats = Object.values(districtMap)
      .filter(d => d.district !== 'ไม่ทราบ')
      .map(d => ({
        province: d.province,
        district: d.district,
        incidentCount: d.items.length,
        avgNearestDist: +(d.items.reduce((s, i) => s + i.nearestDist, 0) / d.items.length).toFixed(2),
        avgTowers2km: +(d.items.reduce((s, i) => s + i.towersIn2km, 0) / d.items.length).toFixed(1),
        deadZoneCount: d.items.filter(i => i.nearestDist > 3).length
      }))
      .sort((a, b) => b.incidentCount - a.incidentCount)
      .slice(0, 15)

    const avgNearest = +(analyzed.reduce((s, i) => s + i.nearestDist, 0) / analyzed.length).toFixed(2)

    res.json({
      totalIncidents: incidents.length,
      totalTowers: towers.length,
      avgNearestDist: avgNearest,
      deadZoneCount: deadZones.length,
      deadZones,
      opCoverage,
      districtStats
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
