import Link from "next/link";
import { LockKeyhole, Radio } from "lucide-react";

interface FooterProps {
  siteTitle: string;
  footerText: string;
}

export function Footer({ siteTitle, footerText }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-cyan-400/15 bg-[#050913]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span className="font-display text-sm font-semibold text-white">
              {siteTitle}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
            {footerText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 sm:text-sm">
          <a
            href="#top"
            className="transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            กลับขึ้นด้านบน
          </a>
          <span aria-hidden="true" className="text-slate-700">
            ·
          </span>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-slate-400 transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ผู้ดูแลระบบ</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
