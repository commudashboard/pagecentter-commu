"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Radio, ShieldCheck } from "lucide-react";

interface NavbarProps {
  siteTitle: string;
  showVideoNav?: boolean;
  showTeamNav?: boolean;
}

const BASE_NAV_LINKS = [
  { href: "#top", label: "หน้าแรก" },
  { href: "#projects", label: "ระบบงาน" },
  { href: "#showcase", label: "ผลงานทีม" },
  { href: "#tools", label: "เครื่องมือ" },
] as const;

export const NAVBAR_COLLAPSE_SCROLL_Y = 24;

export function Navbar({
  siteTitle,
  showVideoNav = false,
  showTeamNav = false,
}: NavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#top");

  const navLinks = [
    BASE_NAV_LINKS[0],
    BASE_NAV_LINKS[1],
    ...(showVideoNav ? [{ href: "#video", label: "วิดีโอ" }] : []),
    BASE_NAV_LINKS[2],
    BASE_NAV_LINKS[3],
    ...(showTeamNav ? [{ href: "#team", label: "สมาชิกทีม" }] : []),
  ];

  useEffect(() => {
    const sectionHrefs = [
      "#top",
      "#projects",
      ...(showVideoNav ? ["#video"] : []),
      "#showcase",
      "#tools",
      ...(showTeamNav ? ["#team"] : []),
    ];

    const syncScrollState = () => {
      setIsScrolled(window.scrollY > NAVBAR_COLLAPSE_SCROLL_Y);

      const threshold = 132;
      let current = "#top";
      for (const href of sectionHrefs) {
        const el = document.getElementById(href.slice(1));
        if (!el) {
          continue;
        }
        if (el.getBoundingClientRect().top <= threshold) {
          current = href;
        }
      }
      setActiveHref(current);
    };

    const syncHashState = () => {
      if (sectionHrefs.includes(window.location.hash)) {
        setActiveHref(window.location.hash);
      }
    };

    syncScrollState();
    window.addEventListener("scroll", syncScrollState, { passive: true });
    window.addEventListener("hashchange", syncHashState);
    return () => {
      window.removeEventListener("scroll", syncScrollState);
      window.removeEventListener("hashchange", syncHashState);
    };
  }, [showVideoNav, showTeamNav]);

  return (
    <header
      data-scrolled={isScrolled ? "true" : "false"}
      className={`sticky top-0 z-40 transition-[background-color,border-color] duration-200 ${
        isScrolled
          ? "border-b border-[#E5E1E5]/90 bg-[#FAF9FB]/92 backdrop-blur-md"
          : "border-b border-transparent bg-[#FAF9FB]"
      }`}
    >
      <div className="flex h-[76px] w-full items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-10 xl:px-12">
        {/* Brand mark + collapsible site title (folds cleanly into the logo on scroll) */}
        <a
          href="#top"
          aria-label={siteTitle}
          className="group inline-flex min-h-[44px] min-w-0 items-center rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] md:justify-self-start"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2A222B] text-white transition-transform duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-105 motion-reduce:transition-none">
            <Radio className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>

          <span
            data-brand-collapsed={isScrolled ? "true" : "false"}
            aria-hidden={isScrolled}
            className={`inline-grid overflow-hidden transition-[grid-template-columns,opacity,margin] duration-300 ease-out motion-reduce:transition-none ${
              isScrolled
                ? "ml-0 grid-cols-[0fr] opacity-0"
                : "ml-2 grid-cols-[1fr] opacity-100 sm:ml-3"
            }`}
          >
            <span
              className={`overflow-hidden whitespace-nowrap font-display text-[0.9375rem] font-bold text-[#2A222B] transition-transform duration-300 ease-out motion-reduce:transition-none sm:text-[1.0625rem] ${
                isScrolled ? "-translate-x-3" : "translate-x-0"
              }`}
            >
              {siteTitle}
            </span>
          </span>
        </a>

        {/* Anchor Navigation (Desktop centered) */}
        <nav
          aria-label="เมนูหลักพอร์ทัล"
          className="hidden items-center gap-1 md:flex md:justify-self-center"
        >
          {navLinks.map((item) => {
            const isCurrent = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isCurrent ? "location" : undefined}
                onClick={() => setActiveHref(item.href)}
                className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
                  isCurrent ? "text-[#2A222B]" : "text-[#5E5560]"
                }`}
              >
                <span data-nav-label="">{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Typeform-style Dark Pill Admin Action */}
        <div className="flex shrink-0 items-center gap-2 md:justify-self-end">
          <Link
            href="/admin"
            className="tf-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:gap-2 sm:px-5 sm:text-sm"
          >
            <ShieldCheck className="h-4 w-4 text-[#DFC4EB]" aria-hidden="true" />
            <span>Admin</span>
          </Link>
        </div>
      </div>

      {/* Compact mobile anchor navigation bar */}
      <nav
        aria-label="เมนูนำทางด่วน"
        className="flex items-center gap-1 overflow-x-auto border-t border-[#E5E1E5]/80 bg-[#FAF9FB]/95 px-2 py-1.5 md:hidden"
      >
        {navLinks.map((item) => {
          const isCurrent = activeHref === item.href;
          return (
            <a
              key={item.href}
              href={item.href}
              aria-current={isCurrent ? "location" : undefined}
              onClick={() => setActiveHref(item.href)}
              className={`inline-flex min-h-[44px] flex-1 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
                isCurrent ? "text-[#2A222B]" : "text-[#5E5560]"
              }`}
            >
              <span data-nav-label="">{item.label}</span>
            </a>
          );
        })}
      </nav>
    </header>
  );
}
