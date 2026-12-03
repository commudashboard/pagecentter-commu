# Communication_center

หน้าเว็บศูนย์กลางการสื่อสารและรวมลิงก์โปรเจกต์ของทีม พร้อมระบบหลังบ้าน **Admin Backoffice** ที่ปลอดภัย สำหรับอัปโหลด/จัดลำดับรูปผลงานทีม แก้ไขลิงก์โปรเจกต์ และปรับข้อความหน้าเว็บได้เอง

## คุณสมบัติหลัก (Stage 1)

- **หน้าหลัก Portal (`/`):**
  - ดีไซน์แนวศูนย์สื่อสาร (**Dark Modern Communication Command Hub**) พร้อมพื้นหลังเคลื่อนไหวด้วย `transform` & `opacity` ล้วน (GPU-composited 60fps + รองรับ `prefers-reduced-motion`)
  - ข้อความเด้งขึ้นเมื่อเลื่อนหน้าจอ (Scroll Reveal)
  - ลิงก์โปรเจกต์เริ่มต้น: **1. ตาราง OT ประจำเดือน** และ **2. แจ้งปัญหาอุปกรณ์ Conference**
  - ส่วนโชว์รูปผลงานทีมเลื่อนสลับ **ซ้าย (ลำดับคี่)** และ **ขวา (ลำดับคู่)** พร้อมรูป placeholder 3 ชิ้นตั้งแต่เริ่มต้น
- **ระบบหลังบ้าน Admin (`/admin/login` และ `/admin`):**
  - ล็อกอินปลอดภัยด้วย `crypto.scrypt` + `timingSafeEqual`, Opaque Session เก็บแฮช SHA-256 ใน PostgreSQL, Rate Limit กันเดารหัสผ่าน (5 ครั้ง/15 นาที), และ CSRF Origin verification
  - จัดการรูปผลงานทีม (อัปโหลดเฉพาะ **JPG / PNG / WebP ≤ 4 MB** ตรวจ **magic bytes** จริง บล็อก SVG), จัดลำดับซ้าย/ขวา, ซ่อน/แสดง, ลบไฟล์พร้อมฐานข้อมูล
  - จัดการลิงก์โปรเจกต์ (ตรวจ URL ปลอดภัย บล็อก `javascript:` XSS), แก้ไขข้อความหน้าเว็บ, และเปลี่ยนรหัสผ่าน Admin
- **Pluggable Storage (`STORAGE_DRIVER`):**
  - `vercel-blob` สำหรับ Deploy ทดสอบบน **Vercel** (Stage 1)
  - `local` สำหรับพัฒนาในเครื่องและย้ายลง **Docker ภายในสำนักงาน** ใน Stage 2 โดยไม่ต้องแก้โค้ด

---

## การติดตั้งและรันในเครื่อง (Local Development)

### 1. เตรียมฐานข้อมูล PostgreSQL และไฟล์ `.env`

คัดลอกไฟล์ `.env.example` เป็น `.env` แล้วใส่ค่าให้ครบ:

```bash
cp .env.example .env
```

ตัวอย่างค่าใน `.env` สำหรับพัฒนาในเครื่อง (สามารถรัน PostgreSQL ชั่วคราวผ่าน Docker ได้ในคำสั่งเดียว):

```bash
docker run -d --name commucenter-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=commucenter \
  -p 5432:5432 postgres:16-alpine
```

จากนั้นกำหนดค่าใน `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/commucenter"
STORAGE_DRIVER="local"
LOCAL_UPLOAD_DIR="./uploads"
ADMIN_USERNAME="admin"
ADMIN_INITIAL_PASSWORD="เปลี่ยนเป็นรหัสผ่านที่ปลอดภัยอย่างน้อย10ตัวอักษร"
```

### 2. สร้างตาราง ใส่ข้อมูลเริ่มต้น และเปิดเซิร์ฟเวอร์

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

เปิดใช้งานได้ที่:
- หน้าหลัก: `http://localhost:3000`
- หน้า Admin Login: `http://localhost:3000/admin/login`

---

## คู่มือลัด PostgreSQL + Prisma (สำหรับผู้คุ้นเคย MongoDB)

| งานที่ทำบ่อย | MongoDB ที่คุ้นเคย | คำสั่งในโปรเจกต์นี้ (PostgreSQL + Prisma) |
| --- | --- | --- |
| เปิดหน้าเว็บดู/แก้ไขข้อมูล | MongoDB Compass | `npm run db:studio` (เปิดหน้า Prisma Studio บนเบราว์เซอร์) |
| อัปเดตโครงสร้างตาราง | แก้ Schema / Model | แก้ `prisma/schema.prisma` แล้วรัน `npm run db:push` |
| ใส่ข้อมูลเริ่มต้น (Admin/ลิงก์/รูปตัวอย่าง) | Seed Script | `npm run db:seed` *(รันซ้ำได้ปลอดภัย ไม่ทับข้อมูลที่แก้แล้ว)* |
| ตรวจ Type + Lint + Test + Build | CI Check | `npm run typecheck && npm run lint && npm test && npm run build` |

---

## การ Deploy ขึ้น Vercel (Stage 1 — ทดสอบและส่งลิงก์ให้ทีมดู)

1. Push โค้ดขึ้น Git Repository (เช่น GitHub) และ Import โปรเจกต์เข้า **Vercel**
2. สร้างฐานข้อมูล **PostgreSQL** บนคลาวด์ (แนะนำ **Neon** Free Tier ผ่าน Vercel Marketplace) เพื่อรับค่า `DATABASE_URL`
3. เปิดใช้งาน **Vercel Blob** ในแท็บ Storage ของโปรเจกต์ Vercel เพื่อรับค่า `BLOB_READ_WRITE_TOKEN`
4. ตั้งค่า Environment Variables ใน Vercel Project Settings:
   - `DATABASE_URL` = Connection string จาก Neon / Cloud PostgreSQL
   - `STORAGE_DRIVER` = `vercel-blob`
   - `BLOB_READ_WRITE_TOKEN` = Token จาก Vercel Blob
   - `ADMIN_USERNAME` = ชื่อผู้ใช้ Admin (เช่น `admin`)
   - `ADMIN_INITIAL_PASSWORD` = รหัสผ่านเริ่มต้นที่แข็งแรง (≥ 10 ตัวอักษร)
   - `APP_ORIGIN` = URL จริงของเว็บ (เช่น `https://your-project.vercel.app`)
   *(ไม่ต้องตั้ง `COOKIE_SECURE` บน Vercel — ระบบเปิด `Secure: true` อัตโนมัติบน HTTPS)*
5. รันสร้างตารางและข้อมูลตั้งต้นเข้า Cloud PostgreSQL ครั้งแรกจากเครื่องของคุณ:
   - **macOS / Linux (Bash):**
     ```bash
     DATABASE_URL="postgresql://..." ADMIN_USERNAME="admin" ADMIN_INITIAL_PASSWORD="..." npm run db:push
     DATABASE_URL="postgresql://..." ADMIN_USERNAME="admin" ADMIN_INITIAL_PASSWORD="..." npm run db:seed
     ```
   - **Windows (PowerShell):**
     ```powershell
     $env:DATABASE_URL="postgresql://..."; $env:ADMIN_USERNAME="admin"; $env:ADMIN_INITIAL_PASSWORD="..."; npm run db:push; npm run db:seed
     ```
6. สั่ง Deploy บน Vercel แล้วตรวจสอบหน้า `/`, `/admin/login`, `/admin` และทดสอบอัปโหลดรูปก่อนส่งลิงก์ให้ทีม

> **Stage 2 (Docker ภายในสำนักงาน):** เมื่อทีมทดสอบบน Vercel และยืนยันว่าโค้ดนิ่งแล้ว จะดำเนินการแพ็ก `Dockerfile` + `docker-compose.yml` (`app` + `postgres:16-alpine` + persistent upload volume) แบบเริ่มใหม่สะอาด (Clean Slate) ตาม Linear Issue `ITT-11`
