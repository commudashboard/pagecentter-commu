import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/guard";
import { prisma } from "@/lib/db";
import {
  adminJson,
  parseJsonBody,
  zodValidationError,
} from "@/lib/http/admin-api";
import { updateSettingsSchema } from "@/lib/security/validation";

export const dynamic = "force-dynamic";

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
} as const;

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const settings = await prisma.siteSetting.findUnique({
    where: { id: "default" },
  });

  return adminJson({ settings: settings ?? DEFAULT_SITE_SETTING }, 200);
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const body = await parseJsonBody(request);
  if (!body.ok) {
    return body.response;
  }

  const parsed = updateSettingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return zodValidationError(parsed.error, "ข้อมูลการตั้งค่าเว็บไซต์ไม่ถูกต้อง");
  }

  const settings = await prisma.siteSetting.upsert({
    where: { id: "default" },
    update: parsed.data,
    create: {
      ...DEFAULT_SITE_SETTING,
      ...parsed.data,
    },
  });

  return adminJson({ settings }, 200);
}
