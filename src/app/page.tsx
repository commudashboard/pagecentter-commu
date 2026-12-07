import { FeaturedVideoSection } from "@/components/portal/FeaturedVideoSection";
import { Footer } from "@/components/portal/Footer";
import { GlobalPresenceSection } from "@/components/portal/GlobalPresenceSection";
import { HeroSection } from "@/components/portal/HeroSection";
import { Navbar } from "@/components/portal/Navbar";
import { ProjectHubSection } from "@/components/portal/ProjectHubSection";
import { PortalMotionConfig } from "@/components/portal/ScrollReveal";
import { TeamMembersSection } from "@/components/portal/TeamMembersSection";
import { TeamShowcaseSection } from "@/components/portal/TeamShowcaseSection";
import { ToolsMarqueeSection } from "@/components/portal/ToolsMarqueeSection";
import { LOWER_ROW_LOGOS, UPPER_ROW_LOGOS } from "@/config/marquee-logos";
import { getPortalData, hasActiveFeaturedVideo } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { settings, links, showcase, members } = await getPortalData();
  const toolCount = UPPER_ROW_LOGOS.length + LOWER_ROW_LOGOS.length;
  const showFeaturedVideo = hasActiveFeaturedVideo(settings);
  const showTeamNav = members.length > 0;

  return (
    <div className="portal-theme relative min-h-screen overflow-x-clip bg-[#FAF9FB] text-[#2A222B]">
      <PortalMotionConfig>
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar
            siteTitle={settings.siteTitle}
            showVideoNav={showFeaturedVideo}
            showTeamNav={showTeamNav}
          />

          <main className="flex-1">
            <HeroSection
              settings={settings}
              links={links}
              linkCount={links.length}
              showcaseCount={showcase.length}
              toolCount={toolCount}
            />

            <ProjectHubSection
              title={settings.projectsTitle}
              subtitle={settings.projectsSubtitle}
              links={links}
            />

            <FeaturedVideoSection settings={settings} />

            <GlobalPresenceSection />

            <TeamShowcaseSection
              title={settings.galleryTitle}
              subtitle={settings.gallerySubtitle}
              items={showcase}
            />

            <ToolsMarqueeSection />

            <TeamMembersSection members={members} />
          </main>

          <Footer
            siteTitle={settings.siteTitle}
            footerText={settings.footerText}
          />
        </div>
      </PortalMotionConfig>
    </div>
  );
}
