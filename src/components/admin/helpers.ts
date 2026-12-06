import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/security/upload-constants";
import type { AllowedIconKey } from "@/lib/security/validation";

export interface AdminIdentity {
  id: string;
  username: string;
}

export interface ShowcaseItemDto {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  storageKey: string | null;
  sortOrder: number;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectLinkDto {
  id: string;
  title: string;
  description: string;
  url: string;
  iconKey: string;
  badgeText: string | null;
  sortOrder: number;
  isVisible: boolean;
  openInNewTab: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettingDto {
  id: string;
  siteTitle: string;
  heroBadge: string;
  heroHeadline: string;
  heroSubtitle: string;
  announcementText: string;
  announcementVisible: boolean;
  projectsTitle: string;
  projectsSubtitle: string;
  galleryTitle: string;
  gallerySubtitle: string;
  footerText: string;
  featuredVideoEnabled: boolean;
  featuredVideoUrl: string;
  featuredVideoEyebrow: string;
  featuredVideoTitle: string;
  featuredVideoCaption: string;
  featuredVideoLoop: boolean;
  updatedAt: string;
}

export interface AdminToast {
  id: number;
  tone: "success" | "error";
  message: string;
}

export const ADMIN_TOAST_SUCCESS_MS = 4500;
export const ADMIN_TOAST_ERROR_MS = 7000;

export interface ShowcaseSideInfo {
  visiblePosition: number;
  side: "left" | "right";
  label: "ฝั่งซ้าย (คี่)" | "ฝั่งขวา (คู่)";
}

export type ClientImageValidationResult =
  | { ok: true }
  | { ok: false; code: "TOO_LARGE" | "INVALID_TYPE"; message: string };

export const DEFAULT_SITE_SETTINGS: SiteSettingDto = {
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
  updatedAt: "",
};

export const LINK_ICON_OPTIONS: ReadonlyArray<{
  key: AllowedIconKey;
  label: string;
}> = [
  { key: "CalendarClock", label: "ตารางเวลา / OT" },
  { key: "MonitorCog", label: "อุปกรณ์ / ระบบประชุม" },
  { key: "Radio", label: "การสื่อสาร / สัญญาณ" },
  { key: "Wrench", label: "แจ้งซ่อม / บำรุงรักษา" },
  { key: "FileSpreadsheet", label: "รายงาน / เอกสาร" },
  { key: "Globe", label: "เว็บไซต์ / พอร์ทัล" },
  { key: "MessageSquare", label: "แชท / ประกาศทีม" },
  { key: "FolderKanban", label: "โปรเจกต์ / งานทีม" },
];

const ALLOWED_CLIENT_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const INVALID_IMAGE_TYPE_MESSAGE =
  "รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WebP เท่านั้น";

function getLowercaseExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === filename.length - 1) {
    return "";
  }
  return filename.slice(lastDot + 1).trim().toLowerCase();
}

/**
 * Performs fast client-side file size (<= 4 MB) and extension/MIME checks
 * before initiating a multipart upload request. Server-side magic-byte
 * validation still acts as the authoritative security boundary.
 */
export function validateClientImageFile(file: {
  name: string;
  type: string;
  size: number;
}): ClientImageValidationResult {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      code: "INVALID_TYPE",
      message: "ไฟล์รูปภาพว่างเปล่าหรือไม่สามารถอ่านไฟล์ได้",
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: "TOO_LARGE",
      message: "ไฟล์รูปภาพต้องมีขนาดไม่เกิน 4 MB",
    };
  }

  const normalizedMime = file.type.trim().toLowerCase();
  const ext = getLowercaseExtension(file.name);

  if (normalizedMime.length > 0) {
    const mimeAllowed = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(
      normalizedMime,
    );
    if (!mimeAllowed) {
      return {
        ok: false,
        code: "INVALID_TYPE",
        message: INVALID_IMAGE_TYPE_MESSAGE,
      };
    }

    if (ext.length > 0 && !ALLOWED_CLIENT_EXTENSIONS.has(ext)) {
      return {
        ok: false,
        code: "INVALID_TYPE",
        message: INVALID_IMAGE_TYPE_MESSAGE,
      };
    }

    return { ok: true };
  }

  if (ext.length > 0 && ALLOWED_CLIENT_EXTENSIONS.has(ext)) {
    return { ok: true };
  }

  return {
    ok: false,
    code: "INVALID_TYPE",
    message: INVALID_IMAGE_TYPE_MESSAGE,
  };
}

/**
 * Returns a new array with the matching item swapped one step up or down,
 * leaving the original array unmutated.
 */
export function moveItemOrder<T extends { id: string }>(
  items: readonly T[],
  id: string,
  direction: "up" | "down",
): T[] {
  const copy = [...items];
  const index = copy.findIndex((item) => item.id === id);
  if (index === -1) {
    return copy;
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= copy.length) {
    return copy;
  }

  const current = copy[index];
  copy[index] = copy[targetIndex];
  copy[targetIndex] = current;
  return copy;
}

/**
 * Applies a target ID ordering onto the current item list while preserving
 * concurrently edited items and appending any newly added items not in `orderedIds`.
 */
export function reorderItemsByIds<T extends { id: string }>(
  items: readonly T[],
  orderedIds: readonly string[],
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: T[] = [];
  const seen = new Set<string>();

  for (const id of orderedIds) {
    const match = byId.get(id);
    if (match && !seen.has(id)) {
      result.push(match);
      seen.add(id);
    }
  }

  for (const item of items) {
    if (!seen.has(item.id)) {
      result.push(item);
    }
  }

  return result;
}

/**
 * Computes alternating left/right public showcase placement for visible items
 * (1st visible -> left/odd, 2nd visible -> right/even, etc.).
 */
export function getShowcaseSideMap(
  items: ReadonlyArray<{ id: string; isVisible: boolean }>,
): Record<string, ShowcaseSideInfo | null> {
  const result: Record<string, ShowcaseSideInfo | null> = {};
  let visibleCount = 0;

  for (const item of items) {
    if (!item.isVisible) {
      result[item.id] = null;
      continue;
    }

    visibleCount += 1;
    const isOdd = visibleCount % 2 === 1;
    result[item.id] = {
      visiblePosition: visibleCount,
      side: isOdd ? "left" : "right",
      label: isOdd ? "ฝั่งซ้าย (คี่)" : "ฝั่งขวา (คู่)",
    };
  }

  return result;
}

/**
 * Extracts a safe Thai/human error string from a parsed API JSON response.
 */
export function extractApiError(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    const message = (payload as { error: string }).error.trim();
    if (message.length > 0) {
      return message;
    }
  }
  return fallback;
}

/**
 * Formats byte sizes for display in upload hints and previews.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Merges an external settings update (e.g. from the topbar Announcement Quick Modal)
 * into a local SettingsManager draft without clobbering unrelated unsaved edits.
 * Any field whose local value still matches `previousSaved` is updated to `nextSaved`.
 */
export function mergeExternalSettings(
  local: SiteSettingDto,
  previousSaved: SiteSettingDto,
  nextSaved: SiteSettingDto,
): SiteSettingDto {
  const pick = <K extends keyof SiteSettingDto>(key: K): SiteSettingDto[K] =>
    local[key] !== previousSaved[key] ? local[key] : nextSaved[key];

  return {
    id: nextSaved.id,
    siteTitle: pick("siteTitle"),
    heroBadge: pick("heroBadge"),
    heroHeadline: pick("heroHeadline"),
    heroSubtitle: pick("heroSubtitle"),
    announcementText: pick("announcementText"),
    announcementVisible: pick("announcementVisible"),
    projectsTitle: pick("projectsTitle"),
    projectsSubtitle: pick("projectsSubtitle"),
    galleryTitle: pick("galleryTitle"),
    gallerySubtitle: pick("gallerySubtitle"),
    footerText: pick("footerText"),
    featuredVideoEnabled: pick("featuredVideoEnabled"),
    featuredVideoUrl: pick("featuredVideoUrl"),
    featuredVideoEyebrow: pick("featuredVideoEyebrow"),
    featuredVideoTitle: pick("featuredVideoTitle"),
    featuredVideoCaption: pick("featuredVideoCaption"),
    featuredVideoLoop: pick("featuredVideoLoop"),
    updatedAt: nextSaved.updatedAt,
  };
}
