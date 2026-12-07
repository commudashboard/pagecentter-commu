"use client";

import type { PortalTeamMember } from "@/lib/portal-data";
import { PortalHeadingReveal } from "./ScrollReveal";
import { TeamMemberCard } from "./TeamMemberCard";

interface TeamMembersSectionProps {
  members: PortalTeamMember[];
}

export function TeamMembersSection({ members }: TeamMembersSectionProps) {
  const visibleMembers = members.filter((member) => member.isVisible !== false);

  if (visibleMembers.length === 0) {
    return null;
  }

  return (
    <section
      id="team"
      aria-labelledby="team-members-heading"
      className="relative scroll-mt-24 overflow-x-clip border-t border-[#E5E1E5]/80 bg-[#F5F3F6] px-4 py-16 sm:px-6 sm:py-24 lg:px-10"
    >
      <div className="mx-auto w-full max-w-[1280px]">
        <PortalHeadingReveal className="mb-10 text-center sm:mb-14">
          <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
            TEAM MEMBERS
          </p>
          <h2
            id="team-members-heading"
            className="font-display text-3xl font-semibold leading-[1.28] tracking-normal text-[#2A222B] sm:text-4xl lg:text-[2.5rem]"
          >
            สมาชิกทีม
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-[1.6] tracking-normal text-[#5E5560] sm:text-base">
            ทีมงาน Communication Center
            ผู้ดูแลระบบสื่อสาร ห้องประชุม และเครื่องมือปฏิบัติการภายในองค์กร
          </p>
        </PortalHeadingReveal>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {visibleMembers.map((member) => (
            <TeamMemberCard key={member.id} member={member} variant="portal" />
          ))}
        </div>
      </div>
    </section>
  );
}
