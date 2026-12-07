import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import {
  DEFAULT_SITE_SETTINGS,
  type ProjectLinkDto,
  type ShowcaseItemDto,
  type SiteSettingDto,
  type TeamMemberDto,
} from "@/components/admin/helpers";
import { getCurrentAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { isPrismaTableMissingError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "จัดการระบบ | Communication_center Admin",
  description: "Backoffice dashboard for Communication_center portal",
};

async function fetchAdminTeamMembers() {
  try {
    return await prisma.teamMember.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
  } catch (error: unknown) {
    if (isPrismaTableMissingError(error)) {
      console.warn(
        "TeamMember table does not exist yet (P2021). Run `npx prisma db push` to enable Team Members management.",
      );
      return [];
    }
    throw error;
  }
}

export default async function AdminPage() {
  const current = await getCurrentAdmin();
  if (!current) {
    redirect("/admin/login");
  }

  const [settingsRow, linksRows, showcaseRows, memberRows] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { id: "default" } }),
    prisma.projectLink.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.showcaseItem.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    fetchAdminTeamMembers(),
  ]);

  const initialSettings: SiteSettingDto = settingsRow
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
        updatedAt: settingsRow.updatedAt.toISOString(),
      }
    : DEFAULT_SITE_SETTINGS;

  const initialLinks: ProjectLinkDto[] = linksRows.map((link) => ({
    id: link.id,
    title: link.title,
    description: link.description,
    url: link.url,
    iconKey: link.iconKey,
    badgeText: link.badgeText,
    sortOrder: link.sortOrder,
    isVisible: link.isVisible,
    openInNewTab: link.openInNewTab,
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
  }));

  const initialShowcase: ShowcaseItemDto[] = showcaseRows.map((item) => ({
    id: item.id,
    title: item.title,
    caption: item.caption,
    category: item.category,
    imageUrl: item.imageUrl,
    storageKey: item.storageKey,
    sortOrder: item.sortOrder,
    isVisible: item.isVisible,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  }));

  const initialMembers: TeamMemberDto[] = memberRows.map((member) => ({
    id: member.id,
    name: member.name,
    role: member.role,
    department: member.department,
    bio: member.bio,
    imageUrl: member.imageUrl,
    storageKey: member.storageKey,
    sortOrder: member.sortOrder,
    isVisible: member.isVisible,
    createdAt: member.createdAt.toISOString(),
    updatedAt: member.updatedAt.toISOString(),
  }));

  return (
    <AdminDashboard
      admin={current.admin}
      initialSettings={initialSettings}
      initialLinks={initialLinks}
      initialShowcase={initialShowcase}
      initialMembers={initialMembers}
    />
  );
}
