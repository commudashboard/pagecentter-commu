import { z } from "zod";
import { isAllowedFeaturedVideoUrl } from "@/lib/media/cloudinary-video";

export const ALLOWED_ICON_KEYS = [
  "CalendarClock",
  "MonitorCog",
  "Radio",
  "Wrench",
  "FileSpreadsheet",
  "Globe",
  "MessageSquare",
  "FolderKanban",
] as const;

export type AllowedIconKey = (typeof ALLOWED_ICON_KEYS)[number];

export const iconKeySchema = z.enum(ALLOWED_ICON_KEYS, {
  message: "ไอคอนที่เลือกไม่อยู่ในรายการที่อนุญาต",
});

// Reject ASCII control characters/tabs/newlines before URL parsing because
// browsers strip them when evaluating href values (e.g. "java\tscript:").
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const FRAGMENT_ANCHOR_RE = /^#[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const HTTP_PROTOCOL_RE = /^https?:\/\//i;

function isSafeUrl(raw: string): boolean {
  if (CONTROL_CHARS_RE.test(raw)) {
    return false;
  }

  if (raw.startsWith("#")) {
    return FRAGMENT_ANCHOR_RE.test(raw);
  }

  if (raw.startsWith("/")) {
    // Block protocol-relative ("//evil.com") and backslash ("/\evil.com") redirects.
    if (raw.startsWith("//") || raw.startsWith("/\\")) {
      return false;
    }
    try {
      const resolved = new URL(raw, "https://safe.local");
      return resolved.origin === "https://safe.local";
    } catch {
      return false;
    }
  }

  if (!HTTP_PROTOCOL_RE.test(raw)) {
    return false;
  }

  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * Accepts only http://, https://, single-slash relative paths (/...), or safe
 * in-page #anchor links while blocking javascript:, data:, vbscript:, and //.
 */
export const safeUrlSchema = z
  .string()
  .trim()
  .min(1, "กรุณาระบุ URL")
  .max(2048, "URL ยาวเกินกำหนด")
  .refine(isSafeUrl, {
    message: "URL ต้องขึ้นต้นด้วย https://, http://, / หรือ # เท่านั้น",
  });

const optionalBadgeSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((value) => value === null || value.length <= 60, {
    message: "ข้อความป้ายกำกับต้องไม่เกิน 60 ตัวอักษร",
  });

const formBooleanSchema = z.preprocess((value) => {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "on") {
      return true;
    }
    if (normalized === "false" || normalized === "0") {
      return false;
    }
  }
  return value;
}, z.boolean());

const nonEmptyPatchMessage = "ต้องระบุข้อมูลอย่างน้อย 1 รายการสำหรับอัปเดต";

export const createLinkSchema = z.object({
  title: z.string().trim().min(1, "กรุณากรอกชื่อระบบงาน").max(120),
  description: z.string().trim().max(500).default(""),
  url: safeUrlSchema,
  iconKey: iconKeySchema.default("Globe"),
  badgeText: optionalBadgeSchema.default(null),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  isVisible: z.boolean().default(true),
  openInNewTab: z.boolean().default(true),
});

// Explicit partial schema without .default() so omitted PATCH fields stay undefined.
export const updateLinkSchema = z
  .object({
    title: z.string().trim().min(1, "กรุณากรอกชื่อระบบงาน").max(120).optional(),
    description: z.string().trim().max(500).optional(),
    url: safeUrlSchema.optional(),
    iconKey: iconKeySchema.optional(),
    badgeText: optionalBadgeSchema.optional(),
    sortOrder: z.number().int().min(0).max(100000).optional(),
    isVisible: z.boolean().optional(),
    openInNewTab: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: nonEmptyPatchMessage,
  });

export const reorderSchema = z.object({
  ids: z
    .array(z.string().trim().min(1).max(128))
    .min(1, "กรุณาระบุรายการสำหรับจัดลำดับ")
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "พบรหัสรายการซ้ำในการจัดลำดับ",
    }),
});

export const createShowcaseMetaSchema = z.object({
  title: z.string().trim().min(1, "กรุณากรอกชื่อผลงาน").max(120),
  caption: z.string().trim().max(500).default(""),
  category: z
    .preprocess((value) => {
      if (typeof value === "string" && value.trim().length === 0) {
        return undefined;
      }
      return value;
    }, z.string().trim().min(1).max(60).default("General")),
  isVisible: formBooleanSchema.default(true),
});

export const updateShowcaseSchema = z
  .object({
    title: z.string().trim().min(1, "กรุณากรอกชื่อผลงาน").max(120).optional(),
    caption: z.string().trim().max(500).optional(),
    category: z.string().trim().min(1, "กรุณาระบุหมวดหมู่").max(60).optional(),
    isVisible: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(100000).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: nonEmptyPatchMessage,
  });

const nullableDepartmentSchema = z
  .union([z.string(), z.null()])
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((value) => value === null || value.length <= 60, {
    message: "ชื่อฝ่ายหรือสังกัดต้องไม่เกิน 60 ตัวอักษร",
  });

const nullableBioSchema = z
  .union([z.string(), z.null()])
  .transform((value) => {
    if (typeof value !== "string") {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((value) => value === null || value.length <= 240, {
    message: "คำแนะนำตัวต้องไม่เกิน 240 ตัวอักษร",
  });

export const createTeamMemberMetaSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อสมาชิก")
    .max(100, "ชื่อสมาชิกต้องไม่เกิน 100 ตัวอักษร"),
  role: z
    .string()
    .trim()
    .min(1, "กรุณากรอกตำแหน่งงาน")
    .max(120, "ตำแหน่งงานต้องไม่เกิน 120 ตัวอักษร"),
  department: nullableDepartmentSchema.optional().default(null),
  bio: nullableBioSchema.optional().default(null),
  isVisible: formBooleanSchema.default(true),
});

export const updateTeamMemberJsonSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "กรุณากรอกชื่อสมาชิก")
      .max(100, "ชื่อสมาชิกต้องไม่เกิน 100 ตัวอักษร")
      .optional(),
    role: z
      .string()
      .trim()
      .min(1, "กรุณากรอกตำแหน่งงาน")
      .max(120, "ตำแหน่งงานต้องไม่เกิน 120 ตัวอักษร")
      .optional(),
    department: nullableDepartmentSchema.optional(),
    bio: nullableBioSchema.optional(),
    isVisible: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(100000).optional(),
    removePhoto: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: nonEmptyPatchMessage,
  });

export const updateTeamMemberFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "กรุณากรอกชื่อสมาชิก")
      .max(100, "ชื่อสมาชิกต้องไม่เกิน 100 ตัวอักษร")
      .optional(),
    role: z
      .string()
      .trim()
      .min(1, "กรุณากรอกตำแหน่งงาน")
      .max(120, "ตำแหน่งงานต้องไม่เกิน 120 ตัวอักษร")
      .optional(),
    department: nullableDepartmentSchema.optional(),
    bio: nullableBioSchema.optional(),
    isVisible: formBooleanSchema.optional(),
    removePhoto: formBooleanSchema.optional(),
  })
  .strict();

export const featuredVideoUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL วิดีโอยาวเกินกำหนด")
  .refine(isAllowedFeaturedVideoUrl, {
    message:
      "กรุณาวางลิงก์วิดีโอจาก Cloudinary (https://res.cloudinary.com/.../video/upload/...) เท่านั้น",
  });

export const updateSettingsSchema = z
  .object({
    siteTitle: z.string().trim().min(1, "กรุณากรอกชื่อเว็บไซต์").max(120).optional(),
    heroBadge: z.string().trim().max(120).optional(),
    heroHeadline: z.string().trim().min(1, "กรุณากรอกหัวข้อหลัก").max(200).optional(),
    heroSubtitle: z.string().trim().max(500).optional(),
    announcementText: z.string().trim().max(300).optional(),
    announcementVisible: z.boolean().optional(),
    projectsTitle: z.string().trim().min(1, "กรุณากรอกหัวข้อส่วนระบบงาน").max(120).optional(),
    projectsSubtitle: z.string().trim().max(300).optional(),
    galleryTitle: z.string().trim().min(1, "กรุณากรอกหัวข้อส่วนผลงาน").max(120).optional(),
    gallerySubtitle: z.string().trim().max(300).optional(),
    footerText: z.string().trim().max(300).optional(),
    featuredVideoEnabled: z.boolean().optional(),
    featuredVideoUrl: featuredVideoUrlSchema.optional(),
    featuredVideoEyebrow: z.string().trim().max(120).optional(),
    featuredVideoTitle: z.string().trim().max(120).optional(),
    featuredVideoCaption: z.string().trim().max(400).optional(),
    featuredVideoLoop: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: nonEmptyPatchMessage,
  });
