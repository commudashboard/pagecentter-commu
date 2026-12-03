import Link from "next/link";
import { Radio, ShieldCheck } from "lucide-react";

interface NavbarProps {
  siteTitle: string;
}

const NAV_LINKS = [
  { href: "#top", label: "หน้าแรก" },
  { href: "#projects", label: "ระบบงาน" },
  { href: "#showcase", label: "ผลงานทีม" },
] as const;

export function Navbar({ siteTitle }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/15 bg-[#060b16]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand with live signal pulse */}
        <a
          href="#top"
          className="group inline-flex min-h-[44px] items-center gap-3 rounded-xl px-1.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-slate-900/90 text-cyan-300 transition-transform duration-200 group-hover:scale-105">
            <Radio className="h-5 w-5" aria-hidden="true" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="portal-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#060b16]" />
            </span>
          </span>

          <div className="flex flex-col">
            <span className="font-display text-sm font-bold text-slate-50 sm:text-base">
              {siteTitle}
            </span>
            <span className="hidden text-[11px] font-medium text-cyan-300/80 sm:block">
              LIVE SIGNAL · INTERNAL PORTAL
            </span>
          </div>
        </a>

        {/* Anchor Navigation (Desktop inline) */}
        <nav
          aria-label="เมนูหลักพอร์ทัล"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[40px] items-center rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-cyan-400/10 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Discreet Admin Shortcut */}
        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-400/20 bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-400/45 hover:bg-slate-800/90 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 sm:text-sm"
          >
            <ShieldCheck className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>Admin</span>
          </Link>
        </div>
      </div>

      {/* Compact mobile anchor navigation bar */}
      <nav
        aria-label="เมนูนำทางด่วน"
        className="flex items-center justify-center gap-1 border-t border-cyan-400/10 px-4 py-1.5 md:hidden"
      >
        {NAV_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-cyan-400/10 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
