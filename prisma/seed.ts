import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const DEFAULT_SITE_SETTING = {
  id: "default",
  siteTitle: "Communication_center",
  heroBadge: "INTERNAL COMMUNICATION COMMAND HUB",
  heroHeadline: "ศูนย์กลางการสื่อสารและระบบงานของทีม",
  heroSubtitle:
    "รวมทางลัดสู่ระบบงานสำคัญ ประกาศข่าวสาร และผลงานของทีม Communication Center ไว้ในจุดเดียว",
  announcementText:
    "ยินดีต้อนรับสู่พอร์ทัล Communication_center — สามารถปรับปรุงลิงก์และภาพผลงานได้ที่หน้า Admin",
  announcementVisible: true,
  projectsTitle: "ระบบงานและลิงก์เชื่อมต่อ",
  projectsSubtitle: "เข้าถึงเครื่องมือและระบบงานภายในของทีมได้อย่างรวดเร็ว",
  galleryTitle: "ผลงานของทีม",
  gallerySubtitle:
    "ภาพรวมภารกิจ กิจกรรม และความสำเร็จของทีม Communication Center",
  footerText: "Communication_center · Internal Team Operations Portal",
  featuredVideoEnabled: false,
  featuredVideoUrl: "",
  featuredVideoEyebrow: "FEATURED MOTION",
  featuredVideoTitle: "",
  featuredVideoCaption: "",
  featuredVideoLoop: true,
};

const INITIAL_PROJECT_LINKS = [
  {
    title: "ตาราง OT ประจำเดือน",
    description:
      "ตรวจสอบและติดตามตารางปฏิบัติงานนอกเวลา (OT) ประจำเดือนของทีม (สามารถอัปเดตลิงก์จริงได้ในหน้า Admin)",
    url: "#ot-schedule",
    iconKey: "CalendarClock",
    badgeText: "รอตั้งค่าลิงก์ในหน้า Admin",
    sortOrder: 1,
    isVisible: true,
    openInNewTab: false,
  },
  {
    title: "แจ้งปัญหาอุปกรณ์ Conference",
    description:
      "แจ้งเหตุขัดข้องหรือขอรับการสนับสนุนด้านอุปกรณ์ห้องประชุมและระบบสื่อสาร (สามารถอัปเดตลิงก์จริงได้ในหน้า Admin)",
    url: "#conference-report",
    iconKey: "MonitorCog",
    badgeText: "รอตั้งค่าลิงก์ในหน้า Admin",
    sortOrder: 2,
    isVisible: true,
    openInNewTab: false,
  },
];

const INITIAL_SHOWCASE_ITEMS = [
  {
    title: "ศูนย์ปฏิบัติการสื่อสาร (Command Operations)",
    caption:
      "ประสานงานและติดตามสถานะระบบสื่อสารภายในองค์กรอย่างต่อเนื่องเพื่อความพร้อมใช้งานสูงสุด",
    category: "Operations",
    imageUrl: "/placeholders/showcase-1.svg",
    storageKey: null,
    sortOrder: 1,
    isVisible: true,
  },
  {
    title: "ความพร้อมระบบห้องประชุมและ Conference",
    caption:
      "ดูแลและสนับสนุนอุปกรณ์ภาพ เสียง และการประชุมทางไกลให้ทุกการเชื่อมต่อราบรื่น",
    category: "Infrastructure",
    imageUrl: "/placeholders/showcase-2.svg",
    storageKey: null,
    sortOrder: 2,
    isVisible: true,
  },
  {
    title: "ทีมงานและระบบอัตโนมัติภายใน",
    caption:
      "พัฒนาเครื่องมือและเวิร์กโฟลว์เพื่อลดงานซ้ำซ้อนและยกระดับประสิทธิภาพของทีม",
    category: "Team & Automation",
    imageUrl: "/placeholders/showcase-3.svg",
    storageKey: null,
    sortOrder: 3,
    isVisible: true,
  },
];

export const INITIAL_TEAM_MEMBERS = [
  {
    name: "สมชาย วัฒนากูล",
    role: "หัวหน้าทีมปฏิบัติการสื่อสาร",
    department: "Command Operations",
    bio: "ดูแลภาพรวมการประสานงานระบบสื่อสารองค์กรและมาตรฐานความพร้อมของทีมตลอด 24 ชั่วโมง",
    imageUrl: null,
    storageKey: null,
    sortOrder: 1,
    isVisible: true,
  },
  {
    name: "ณัฐิดา พรหมพิทักษ์",
    role: "ผู้เชี่ยวชาญระบบห้องประชุมและ Conference",
    department: "Infrastructure",
    bio: "รับผิดชอบระบบภาพ เสียง และความเสถียรของห้องประชุมผู้บริหารทั้งในและต่างประเทศ",
    imageUrl: null,
    storageKey: null,
    sortOrder: 2,
    isVisible: true,
  },
  {
    name: "กิตติพงศ์ เจริญสุข",
    role: "วิศวกรระบบอัตโนมัติและพอร์ทัลทีม",
    department: "Team & Automation",
    bio: "พัฒนาเครื่องมือภายใน แดชบอร์ดติดตามงาน และเชื่อมต่อเวิร์กโฟลว์ลดงานซ้ำซ้อน",
    imageUrl: null,
    storageKey: null,
    sortOrder: 3,
    isVisible: true,
  },
  {
    name: "พิมพ์ชนก อรุณรุ่ง",
    role: "ผู้ประสานงานเครือข่ายและสนับสนุนปฏิบัติการ",
    department: "Operations Support",
    bio: "ประสานงานตารางปฏิบัติงานนอกเวลา (OT) แจ้งเตือนสถานะ และสนับสนุนผู้ใช้งานทุกสายงาน",
    imageUrl: null,
    storageKey: null,
    sortOrder: 4,
    isVisible: true,
  },
];

/**
 * Idempotently seeds initial portal settings, default project links, and showcase placeholders.
 */
export async function seedDatabase(client?: PrismaClient): Promise<void> {
  const ownsClient = !client;
  const db = client ?? new PrismaClient();

  try {
    const adminCount = await db.adminUser.count();
    if (adminCount === 0) {
      const username = process.env.ADMIN_USERNAME?.trim();
      const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;

      if (!username || !initialPassword || initialPassword.trim().length === 0) {
        throw new Error(
          "ADMIN_USERNAME and ADMIN_INITIAL_PASSWORD are required when seeding an empty AdminUser table.",
        );
      }

      const passwordHash = await hashPassword(initialPassword);
      await db.adminUser.create({
        data: {
          username,
          passwordHash,
        },
      });
    }

    await db.siteSetting.upsert({
      where: { id: "default" },
      update: {},
      create: DEFAULT_SITE_SETTING,
    });

    const linkCount = await db.projectLink.count();
    if (linkCount === 0) {
      await db.projectLink.createMany({
        data: INITIAL_PROJECT_LINKS,
      });
    }

    const showcaseCount = await db.showcaseItem.count();
    if (showcaseCount === 0) {
      await db.showcaseItem.createMany({
        data: INITIAL_SHOWCASE_ITEMS,
      });
    }

    const memberCount = await db.teamMember.count();
    if (memberCount === 0) {
      await db.teamMember.createMany({
        data: INITIAL_TEAM_MEMBERS,
      });
    }
  } finally {
    if (ownsClient) {
      await db.$disconnect();
    }
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectExecution) {
  seedDatabase().catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  });
}
