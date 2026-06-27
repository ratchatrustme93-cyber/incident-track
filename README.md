# Incident Tracker — จชต.

ระบบติดตามและวิเคราะห์เหตุการณ์ความไม่สงบในพื้นที่จังหวัดชายแดนภาคใต้ (ยะลา · ปัตตานี · นราธิวาส) เพื่อสนับสนุนการวิเคราะห์รูปแบบเหตุการณ์และการตัดสินใจเชิงยุทธวิธี

---

## แอปนี้คืออะไร

Incident Tracker คือ dashboard สำหรับบันทึก วิเคราะห์ และติดตามเหตุการณ์ความไม่สงบใน 3 จังหวัดชายแดนใต้ โดยรวบรวมข้อมูลจากหลายแหล่ง ทั้งการบันทึกเองและการดึงข่าวอัตโนมัติ แล้วแสดงผลบนแผนที่และกราฟเพื่อหา pattern ของเหตุการณ์ รวมถึงวิเคราะห์ความเคลื่อนไหวและที่ตั้งเซลล์ BRN โดยประมาณ

---

## ฟีเจอร์หลัก

### 🗺️ แผนที่ (Map)
- แสดงจุดเกิดเหตุบนแผนที่จริง (OpenStreetMap)
- **Heatmap** — แสดงพื้นที่ความเสี่ยงสูง
- คลิกบนแผนที่เพื่อปักหมุดพิกัดเหตุการณ์ใหม่
- Popup แสดงรายละเอียด: ประเภท / วันที่ / ผู้เสียชีวิต / บาดเจ็บ
- คลิกรายการใน sidebar → แผนที่ fly to + เปิด popup อัตโนมัติ

### 📊 วิเคราะห์ (Analytics)
- สถิติรวม: จำนวนเหตุ / ผู้เสียชีวิต / บาดเจ็บ แยกจังหวัด
- Pie chart ประเภทเหตุการณ์
- Bar chart รายเดือนและรายชั่วโมง

### 🔍 ข่าวกรอง (Intelligence)
- โซนปฏิบัติการ — ตารางอำเภอเรียงตามระดับภัยคุกคาม (สูงมาก / สูง / ปานกลาง)
- ยุทธวิธีต่อจังหวัด — เปรียบเทียบรูปแบบการก่อเหตุของแต่ละพื้นที่
- รูปแบบเวลาก่อเหตุ — bar chart 24 ชั่วโมง พร้อมไฮไลต์ช่วงอันตราย
- เหตุการณ์สูญเสียสูงสุด 8 อันดับ
- การประเมินเชิงยุทธวิธีอัตโนมัติจากข้อมูลจริง
- ประวัติการซิงก์ข้อมูล (log)

### 🎯 ความเคลื่อนไหว (Movement Analysis)
- **Weighted Centroid Clustering** — คำนวณศูนย์กลางปฏิบัติการแต่ละโซน โดยใช้น้ำหนักจากความรุนแรง / ผู้เสียชีวิต / บาดเจ็บ
- **ที่กบดานโดยประมาณ** — ขยับ centroid ไปทางชายแดน/พื้นที่ป่า ตามรูปแบบที่ BRN ใช้
- วงกลมโซนปฏิบัติการสีตามระดับภัย + เส้น corridor ความเคลื่อนไหว
- คะแนนภัยคุกคามรายอำเภอ พร้อมรัศมีปฏิบัติการและเหตุใน 6 เดือนล่าสุด
- กราฟแนวโน้มรายเดือน 12 เดือน แยก 3 จังหวัด
- **แท็บ "เสาสัญญาณ"** — วิเคราะห์ความหนาแน่น cell tower (OpenCelliD) รอบจุดเกิดเหตุ, Dead Zone, operator coverage
- Toggle แสดงเสาสัญญาณบนแผนที่ แยกสีตาม operator (AIS / True / DTAC / NT)

### ⚡ เซลล์ปฏิบัติการ (Cell Analysis)
- **เชื่อมโยงเหตุการณ์อัตโนมัติ** ด้วย graph clustering (BFS) จากเกณฑ์:
  - ยุทธวิธีเดียวกัน + ระยะ ≤ 20 กม. + ห่างกัน ≤ 7 วัน (high confidence)
  - ระยะ ≤ 10 กม. + ห่างกัน ≤ 3 วัน (medium — โจมตีพร้อมกัน)
- **ระบบ ID** ตามจังหวัดหลัก: `ย.001` (ยะลา) · `ป.001` (ปัตตานี) · `น.001` (นราธิวาส)
- เรียงตาม Threat Score: จำนวนเหตุ + ผู้เสียชีวิต×5 + บาดเจ็บ + เหตุ 90 วัน×3
- Filter: ทั้งหมด / ยังเคลื่อนไหว (90 วัน) / ภัยสูง
- คลิกขยายดูรายการเหตุการณ์ทั้งหมดในแต่ละกลุ่ม

### 📋 รายการ & กรองข้อมูล
- กรองตามจังหวัด / ประเภทเหตุ / ช่วงวันที่
- แสดงลิงก์อ้างอิงข่าวต้นฉบับในทุกรายการ
- แก้ไข / ลบ ได้จากรายการ

### 📰 รอยืนยัน (Draft Review)
- ข่าวที่ดึงอัตโนมัติเข้า queue รอยืนยัน
- กด "ยืนยัน" เพื่อปรับพิกัดให้แม่นยำก่อนขึ้นแผนที่
- กด "ลบ" ถ้าไม่เกี่ยวข้อง

### 🔄 อัพเดตอัตโนมัติ
- ดึงข่าวจาก Google News ทุกวัน 07:00 น. (cron)
- หน้าเว็บ refresh ข้อมูลทุก 5 นาที
- บันทึก sync log ทุกครั้ง ดูได้ใน tab ข่าวกรอง

---

## แหล่งข้อมูลและการอ้างอิง

### ข้อมูลที่ใช้ในระบบ

ข้อมูลในระบบรวบรวมจาก 3 แหล่งหลัก:

#### 1. Google News RSS (อัตโนมัติ รายวัน)
ดึงข่าวจาก `news.google.com/rss/search` ด้วย keyword:
- `ยะลา ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี`
- `ปัตตานี ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี`
- `นราธิวาส ระเบิด OR ลอบยิง OR วางเพลิง OR โจมตี`

แหล่งข่าวที่ปรากฏในระบบ ได้แก่:
- ไทยรัฐ (thairath.co.th)
- มติชน (matichon.co.th)
- ไทย PBS (thaipbs.or.th)
- Bangkok Post
- Manager Online (mgronline.com)
- Ch7 (ch7.com)
- สำนักข่าวอิศรา (isranews.org)
- JS100 (js100.com)
- TopNews, Thaipost, แนวหน้า และอื่นๆ

#### 2. บันทึกเอง (Manual Entry)
ข้อมูล 25 เหตุการณ์แรกบันทึกจากข่าวสาธารณะ (2023–2026) ได้แก่:
- ไทย PBS รายงานพิเศษ จชต.
- Manager Online — ข่าว 3 จังหวัดชายแดน
- Bangkok Post — Southern Unrest

ข้อมูลที่บันทึกมือประกอบด้วย: วันที่ / เวลา / พิกัดระดับอำเภอ / จำนวนผู้เสียชีวิตและบาดเจ็บ

#### 3. ACLED API (รอการอนุมัติ)
- [Armed Conflict Location & Event Data Project](https://acleddata.com)
- ฐานข้อมูลความขัดแย้งที่ได้รับการยืนยันจากนักวิจัยอิสระ
- ครอบคลุมไทยตั้งแต่ปี 2015 ถึงปัจจุบัน
- ต้องสมัครและรอ API access approval

### การตรวจสอบความถูกต้อง (Verification)

| ประเภทข้อมูล | วิธีตรวจสอบ |
|---|---|
| ข่าว RSS | ผ่าน workflow "รอยืนยัน" — ผู้ใช้ตรวจสอบก่อนขึ้นแผนที่ |
| พิกัด | Geocoding ด้วย Nominatim (OSM) ระดับอำเภอ |
| ผู้เสียชีวิต/บาดเจ็บ | ตรวจจับอัตโนมัติจากเนื้อหาข่าว + ตรวจซ้ำมือ |
| ข้อมูลบันทึกเอง | อ้างอิงจากแหล่งข่าวสาธารณะที่ระบุ URL |

> **หมายเหตุ:** ข้อมูลที่ยังไม่ผ่านการยืนยันพิกัดจะแสดงสถานะ `draft` และไม่ปรากฏบนแผนที่จนกว่าผู้ใช้จะยืนยัน

### การวิเคราะห์ความเคลื่อนไหว

การคำนวณ **ศูนย์กลางปฏิบัติการ** และ **ที่กบดานโดยประมาณ** ใช้วิธี:

- **Weighted Centroid** — ค่าเฉลี่ยพิกัดถ่วงน้ำหนักด้วย `severity + deaths×3 + injured×0.5`
- **Threat Score** = `count×2 + deaths×5 + injured + avgSeverity×3 + recentCount×3`
- **Hideout Estimate** — ขยับ centroid −0.04° lat, +0.02° lng (ทิศใต้-ตะวันออก ไปทางชายแดนไทย-มาเลย์และพื้นที่ป่า)

> ผลการวิเคราะห์เป็นการประมาณเชิงสถิติจากรูปแบบเหตุการณ์เท่านั้น ไม่ใช่ข้อมูลข่าวกรองที่ได้รับการยืนยัน

---

## ระบบ Authentication

### สิทธิ์การใช้งาน

| ฟีเจอร์ | สาธารณะ | เจ้าหน้าที่ (login) |
|---|---|---|
| ดูแผนที่ / วิเคราะห์ / รายการ | ✅ | ✅ |
| ข่าวกรอง / ความเคลื่อนไหว | ✅ | ✅ |
| บันทึก / แก้ไข / ลบเหตุการณ์ | ❌ | ✅ |
| ข่าวกรอง / ความเคลื่อนไหว / เซลล์ | ✅ | ✅ |
| tab รอยืนยัน (draft review) | ❌ | ✅ |

### วิธีเข้าสู่ระบบ (ซ่อน)

ไม่มีปุ่ม login บน UI — เพื่อความปลอดภัย เจ้าหน้าที่ต้องพิมพ์ **`bt04`** บนคีย์บอร์ดตอนไหนก็ได้ modal login จะปรากฏขึ้นทันที

### สร้าง / อัพเดต user

```bash
node scripts/create-user.js <username> <password>
```

> Token มีอายุ 7 วัน เก็บใน `localStorage` ฝั่ง browser

---

## Tech Stack

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 18 + Vite (port 5174) |
| แผนที่ | Leaflet.js + leaflet.heat (CDN) |
| กราฟ | Recharts |
| Backend | Node.js + Express (port 3005) |
| ORM | Prisma 5 |
| Database | PostgreSQL 17 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Geocoding | Nominatim (OpenStreetMap) |
| Auto sync | System crontab |

---

## โครงสร้างโปรเจกต์

```
incident-tracker/
├── backend/
│   ├── server.js                   # Express app (port 3005)
│   ├── routes/
│   │   ├── incidents.js            # API endpoints ทั้งหมด
│   │   └── auth.js                 # login endpoint
│   ├── middleware/
│   │   └── auth.js                 # JWT middleware
│   ├── prisma/
│   │   └── schema.prisma           # Incident + SyncLog models
│   ├── scripts/
│   │   ├── sync-rss.js             # ดึงข่าวจาก Google News (รายวัน)
│   │   ├── sync-acled.js           # ดึงข้อมูลจาก ACLED API
│   │   ├── geocode.js              # Geocoding พิกัดระดับอำเภอ
│   │   ├── import-csv.js           # Import จาก CSV
│   │   ├── create-user.js          # สร้าง/อัพเดต user account
│   │   ├── reextract-casualties.js # คำนวณ deaths/injured ใหม่จาก description
│   │   └── template.csv            # ตัวอย่าง CSV 25 เหตุการณ์
│   └── .env
└── frontend/
    └── src/
        ├── App.jsx
        ├── components/
        │   ├── MapView.jsx          # แผนที่ Leaflet
        │   ├── Charts.jsx           # กราฟ Recharts
        │   ├── StatsCards.jsx       # การ์ดสถิติ
        │   ├── IncidentForm.jsx     # ฟอร์มบันทึกเหตุ
        │   ├── IncidentList.jsx     # รายการ + fly to map
        │   ├── DraftList.jsx        # รายการรอยืนยัน
        │   ├── IntelAnalysis.jsx    # tab ข่าวกรอง
        │   ├── MovementAnalysis.jsx # tab ความเคลื่อนไหว + เสาสัญญาณ
        │   └── ClusterAnalysis.jsx  # tab เซลล์ปฏิบัติการ (ย./ป./น.)
        └── api/
            └── incidents.js
```

---

## การติดตั้ง

```bash
# 1. สร้างฐานข้อมูล
PGPASSWORD=postgres psql -U postgres -h localhost -c "CREATE DATABASE incident_tracker;"

# 2. Backend
cd backend
npm install
cp .env.example .env   # แก้ DATABASE_URL
npx prisma db push
npm run dev

# 3. Frontend
cd frontend
npm install
npm run dev
```

**.env:**
```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/incident_tracker"
PORT=3005
JWT_SECRET=your-secret-key-here
ACLED_EMAIL=your_email
ACLED_PASSWORD=your_password
```

**สร้าง user แรก:**
```bash
cd backend
node scripts/create-user.js <username> <password>
```

---

## API Endpoints

| Method | Path | คำอธิบาย |
|---|---|---|
**Public (ไม่ต้อง login):**

| Method | Path | คำอธิบาย |
|---|---|---|
| POST | `/api/auth/login` | เข้าสู่ระบบ → รับ JWT token |
| GET | `/api/incidents` | เหตุการณ์ทั้งหมด (รองรับ filter) |
| GET | `/api/incidents/stats` | สถิติสรุป |
| GET | `/api/incidents/intel` | ข้อมูลเชิงข่าวกรอง |
| GET | `/api/incidents/movement` | ข้อมูลการเคลื่อนไหว / clustering |
| GET | `/api/incidents/clusters` | เชื่อมโยงกลุ่มปฏิบัติการ (ย./ป./น.) |
| GET | `/api/incidents/logs` | ประวัติการซิงก์ |
| GET | `/api/incidents/drafts` | ข่าวรอยืนยัน |
| GET | `/api/celltowers` | ข้อมูลเสาสัญญาณ (OpenCelliD) |
| GET | `/api/celltowers/analysis` | วิเคราะห์เสาสัญญาณรอบจุดเกิดเหตุ |

**ต้อง login (Bearer token):**

| Method | Path | คำอธิบาย |
|---|---|---|
| POST | `/api/incidents` | บันทึกเหตุการณ์ใหม่ |
| PUT | `/api/incidents/:id` | แก้ไขเหตุการณ์ |
| POST | `/api/incidents/:id/confirm` | ยืนยัน draft |
| DELETE | `/api/incidents/:id` | ลบเหตุการณ์ |

---

## Cron Jobs

```
06:00  sync-acled.js   → ACLED API
07:00  sync-rss.js     → Google News RSS
```

รัน manual:
```bash
node scripts/sync-rss.js
node scripts/geocode.js
node scripts/reextract-casualties.js
```

---

## ข้อมูลที่เก็บต่อเหตุการณ์

| Field | คำอธิบาย |
|---|---|
| date | วันที่และเวลาเกิดเหตุ |
| province | จังหวัด (ยะลา / ปัตตานี / นราธิวาส) |
| district | อำเภอ |
| subdistrict | ตำบล |
| lat / lng | พิกัดจุดเกิดเหตุ |
| type | ประเภท: attack / bomb / shooting / arson / other |
| severity | ความรุนแรง 1–5 |
| deaths | ผู้เสียชีวิต |
| injured | ผู้บาดเจ็บ |
| description | รายละเอียดจากข่าว |
| status | confirmed / draft |
| sourceUrl | URL ข่าวต้นฉบับ |
| acledId | ID จาก ACLED (ถ้ามี) |
