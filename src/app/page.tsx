import { Footer } from "@/components/portal/Footer";
import { HeroSection } from "@/components/portal/HeroSection";
import { Navbar } from "@/components/portal/Navbar";
import { ProjectHubSection } from "@/components/portal/ProjectHubSection";
import { PortalMotionConfig } from "@/components/portal/ScrollReveal";
import { SignalBackground } from "@/components/portal/SignalBackground";
import { TeamShowcaseSection } from "@/components/portal/TeamShowcaseSection";
import { getPortalData } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { settings, links, showcase } = await getPortalData();

  return (
    <div className="portal-theme relative min-h-screen overflow-x-clip bg-[#060b16] text-slate-100">
      <SignalBackground />

      <PortalMotionConfig>
        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar siteTitle={settings.siteTitle} />

          <main className="flex-1">
            <HeroSection
              settings={settings}
              linkCount={links.length}
              showcaseCount={showcase.length}
            />

            <ProjectHubSection
              title={settings.projectsTitle}
              subtitle={settings.projectsSubtitle}
              links={links}
            />

            <TeamShowcaseSection
              title={settings.galleryTitle}
              subtitle={settings.gallerySubtitle}
              items={showcase}
            />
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
