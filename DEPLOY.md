# Deploy Incident Tracker → Cloud VPS

## ภาพรวม

```
User → domain.com → Nginx (port 80/443) → Express backend (port 3005)
                                         → React build (static files)
```

---

## ขั้นตอนที่ 1 — ซื้อ Cloud VPS SSD

- ซื้อจาก Hostatom → เลือก **Cloud VPS SSD**
- OS เลือก **Ubuntu 22.04 LTS**
- spec แนะนำขั้นต่ำ: RAM 1-2 GB, SSD 20 GB
- หลังสมัครจะได้:
  - IP address เช่น `103.x.x.x`
  - username: `root`
  - password: (ส่งมาทาง email)

---

## ขั้นตอนที่ 2 — เชื่อมต่อเข้าเครื่อง

```bash
ssh root@103.x.x.x
# กรอก password ที่ได้รับมา
```

---

## ขั้นตอนที่ 3 — ติดตั้ง Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
node -v   # ควรได้ v20.x.x
npm -v
```

---

## ขั้นตอนที่ 4 — ติดตั้ง PostgreSQL

```bash
apt install -y postgresql postgresql-contrib
systemctl start postgresql
systemctl enable postgresql

# สร้าง database
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"
sudo -u postgres createdb incident_tracker
```

---

## ขั้นตอนที่ 5 — ติดตั้ง Nginx และ PM2

```bash
# Nginx (reverse proxy)
apt install -y nginx
systemctl start nginx
systemctl enable nginx

# PM2 (process manager — ให้ app รันตลอดเวลา)
npm install -g pm2
```

---

## ขั้นตอนที่ 6 — อัพโหลด Project

### วิธีที่ 1: ใช้ Git (แนะนำ)
```bash
cd /var/www
git clone https://github.com/YOUR_USERNAME/incident-tracker.git
```

### วิธีที่ 2: ใช้ scp อัพโหลดจากเครื่องตัวเอง
```bash
# รันจาก terminal บนเครื่องตัวเอง (ไม่ใช่บน VPS)
scp -r ~/Desktop/Projects/incident-tracker root@103.x.x.x:/var/www/
```

---

## ขั้นตอนที่ 7 — ตั้งค่า Backend

```bash
cd /var/www/incident-tracker/backend

# ติดตั้ง dependencies
npm install

# สร้าง .env
nano .env
```

ใส่ข้อมูลใน .env:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/incident_tracker"
PORT=3005
JWT_SECRET="bt04-incident-tracker-jchdt-2025"
```

```bash
# push database schema
npx prisma db push

# สร้าง user สำหรับ login
node scripts/create-user.js admin YOUR_PASSWORD

# รัน backend ด้วย PM2
pm2 start server.js --name incident-backend
pm2 save
pm2 startup   # ให้รันอัตโนมัติเมื่อ VPS reboot
```

---

## ขั้นตอนที่ 8 — Build Frontend

```bash
cd /var/www/incident-tracker/frontend

# ติดตั้ง dependencies
npm install

# แก้ไข API URL ให้ชี้ไป domain จริง
nano src/api/incidents.js
# เปลี่ยน baseURL จาก http://localhost:3005/api เป็น http://103.x.x.x:3005/api
# หรือ https://domain.com/api (ถ้ามี domain)

# build
npm run build
# ได้ไฟล์ static ใน dist/
```

---

## ขั้นตอนที่ 9 — ตั้งค่า Nginx

```bash
nano /etc/nginx/sites-available/incident-tracker
```

วางข้อมูลนี้:
```nginx
server {
    listen 80;
    server_name 103.x.x.x;   # เปลี่ยนเป็น domain ถ้ามี เช่น incident.mydomain.com

    # Frontend (React static files)
    location / {
        root /var/www/incident-tracker/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:3005/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
# เปิดใช้งาน config
ln -s /etc/nginx/sites-available/incident-tracker /etc/nginx/sites-enabled/
nginx -t          # ตรวจสอบ config ถูกต้อง
systemctl reload nginx
```

---

## ขั้นตอนที่ 10 — ผูก Domain (ถ้ามี)

1. เข้าไปที่ DNS ของ domain provider
2. เพิ่ม A Record:
   ```
   Type: A
   Name: @ หรือ incident
   Value: 103.x.x.x  (IP ของ VPS)
   TTL: 3600
   ```
3. รอ DNS propagate ประมาณ 10-30 นาที
4. แก้ `server_name` ใน Nginx เป็น domain จริง

### ติดตั้ง SSL (HTTPS) ฟรีด้วย Let's Encrypt
```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d yourdomain.com
# certbot จะตั้งค่า HTTPS ให้อัตโนมัติ
```

---

## คำสั่งที่ใช้บ่อย

```bash
# ดู backend รันอยู่ไหม
pm2 status

# ดู log backend
pm2 logs incident-backend

# restart backend
pm2 restart incident-backend

# อัพเดต code (ถ้าใช้ git)
cd /var/www/incident-tracker
git pull
cd backend && npm install
cd ../frontend && npm install && npm run build
pm2 restart incident-backend
systemctl reload nginx
```

---

## Checklist ก่อน deploy

- [ ] ซื้อ Cloud VPS SSD (Ubuntu 22.04)
- [ ] เชื่อมต่อ SSH ได้
- [ ] ติดตั้ง Node.js v20
- [ ] ติดตั้ง PostgreSQL + สร้าง DB
- [ ] ติดตั้ง Nginx + PM2
- [ ] อัพโหลด project
- [ ] ตั้งค่า .env
- [ ] npx prisma db push
- [ ] สร้าง admin user
- [ ] pm2 start + pm2 save
- [ ] build frontend
- [ ] ตั้งค่า Nginx
- [ ] ทดสอบเข้าผ่าน browser
- [ ] (ถ้ามี domain) ผูก DNS + ติดตั้ง SSL
