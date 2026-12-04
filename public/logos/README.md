# โฟลเดอร์สำหรับวางโลโก้แถวเลื่อน (Tools Marquee)

วางไฟล์รูปโลโก้ (รองรับ `.png`, `.svg`, `.webp`, `.jpg` — แนะนำพื้นหลังโปร่งใส อัตราส่วนแนวนอนประมาณ 2.5:1) ลงในโฟลเดอร์นี้ได้เลยครับ

## วิธีเปิดใช้งานโลโก้ของคุณ (2 ขั้นตอน)

1. วางไฟล์โลโก้ลงใน `public/logos/` เช่น `public/logos/microsoft-teams.png`
2. เปิดไฟล์ `src/config/marquee-logos.ts` แล้วใส่ `imageSrc` ให้รายการที่ต้องการใน `UPPER_ROW_LOGOS` (แถวบน เลื่อนซ้าย) หรือ `LOWER_ROW_LOGOS` (แถวล่าง เลื่อนขวา):

```ts
{
  id: "upper-1",
  name: "Microsoft Teams",
  imageSrc: "/logos/microsoft-teams.png",
  href: "https://teams.microsoft.com", // ใส่หรือไม่ใส่ก็ได้
}
```

- สามารถเพิ่มหรือลดจำนวนรายการในแต่ละแถวได้อย่างอิสระ ระบบจะต่อแถวให้เลื่อนวนลูปต่อเนื่องโดยอัตโนมัติครับ
- สามารถแก้ข้อความหัวข้อและ Eyebrow ของโซนนี้ได้ที่ `TOOLS_MARQUEE_COPY` ในไฟล์เดียวกันครับ
