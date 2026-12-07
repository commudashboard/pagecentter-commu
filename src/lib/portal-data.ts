import { prisma } from "@/lib/db";
import { isPrismaTableMissingError } from "@/lib/db-errors";
import { hasConfiguredFeaturedVideoUrl } from "@/lib/media/cloudinary-video";

export interface PortalSiteSetting {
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
}

export interface PortalProjectLink {
  id: string;
  title: string;
  description: string;
  url: string;
  iconKey: string;
  badgeText: string | null;
  sortOrder: number;
  isVisible: boolean;
  openInNewTab: boolean;
}

export interface PortalShowcaseItem {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface PortalTeamMember {
  id: string;
  name: string;
  role: string;
  department: string | null;
  bio: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isVisible: boolean;
}

export interface PortalData {
  settings: PortalSiteSetting;
  links: PortalProjectLink[];
  showcase: PortalShowcaseItem[];
  members: PortalTeamMember[];
}

export const DEFAULT_PORTAL_SITE_SETTING: PortalSiteSetting = {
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

/**
 * Returns true only when the Featured Video section is explicitly enabled and
 * configured with a non-empty allowlisted video URL.
 */
export function hasActiveFeaturedVideo(
  settings: Pick<
    PortalSiteSetting,
    "featuredVideoEnabled" | "featuredVideoUrl"
  >,
): boolean {
  return (
    settings.featuredVideoEnabled &&
    hasConfiguredFeaturedVideoUrl(settings.featuredVideoUrl)
  );
}

async function fetchVisibleTeamMembers() {
  try {
    return await prisma.teamMember.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
  } catch (error: unknown) {
    if (isPrismaTableMissingError(error)) {
      console.warn(
        "TeamMember table does not exist yet (P2021). Run `npx prisma db push` to enable Team Members Directory.",
      );
      return [];
    }
    throw error;
  }
}

/**
 * Fetches public portal settings, visible project links, visible showcase items,
 * and visible team members sorted by `sortOrder`, safely falling back to defaults
 * when `SiteSetting` is missing or `TeamMember` has not been pushed yet.
 */
export async function getPortalData(): Promise<PortalData> {
  const [settingsRow, linkRows, showcaseRows, memberRows] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { id: "default" } }),
    prisma.projectLink.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.showcaseItem.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    fetchVisibleTeamMembers(),
  ]);

  const settings: PortalSiteSetting = settingsRow
    ? {
        id: settingsRow.id,
        siteTitle: settingsRow.siteTitle,
        heroBadge: settingsRow.heroBadge,
        heroHeadline: settingsRow.heroHeadline,
        heroSubtitle: settingsRow.heroSubtitle,
        announcementText: settingsRow.announcementText,
        announcementVisible: settingsRow.announcementVisible,
        projectsTitle: settingsRow.projectsTitle,
        projectsSubtitle: settingsRow.projectsSubtitle,
        galleryTitle: settingsRow.galleryTitle,
        gallerySubtitle: settingsRow.gallerySubtitle,
        footerText: settingsRow.footerText,
        featuredVideoEnabled: settingsRow.featuredVideoEnabled,
        featuredVideoUrl: settingsRow.featuredVideoUrl,
        featuredVideoEyebrow: settingsRow.featuredVideoEyebrow,
        featuredVideoTitle: settingsRow.featuredVideoTitle,
        featuredVideoCaption: settingsRow.featuredVideoCaption,
        featuredVideoLoop: settingsRow.featuredVideoLoop,
      }
    : DEFAULT_PORTAL_SITE_SETTING;

  const links: PortalProjectLink[] = linkRows
    .filter((link) => link.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((link) => ({
      id: link.id,
      title: link.title,
      description: link.description,
      url: link.url,
      iconKey: link.iconKey,
      badgeText: link.badgeText,
      sortOrder: link.sortOrder,
      isVisible: link.isVisible,
      openInNewTab: link.openInNewTab,
    }));

  const showcase: PortalShowcaseItem[] = showcaseRows
    .filter((item) => item.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({
      id: item.id,
      title: item.title,
      caption: item.caption,
      category: item.category,
      imageUrl: item.imageUrl,
      sortOrder: item.sortOrder,
      isVisible: item.isVisible,
    }));

  const members: PortalTeamMember[] = memberRows
    .filter((member) => member.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((member) => ({
      id: member.id,
      name: member.name,
      role: member.role,
      department: member.department,
      bio: member.bio,
      imageUrl: member.imageUrl,
      sortOrder: member.sortOrder,
      isVisible: member.isVisible,
    }));

  return {
    settings,
    links,
    showcase,
    members,
  };
}
