import Link from "next/link";
import { ArrowUp, LockKeyhole, Radio } from "lucide-react";

interface FooterProps {
  siteTitle: string;
  footerText: string;
}

export function Footer({ siteTitle, footerText }: FooterProps) {
  return (
    <div className="relative z-10">
      {/* Typeform Editorial Bottom CTA Band */}
      <section className="bg-[#FAF9FB] px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-balance font-serif text-3xl font-normal leading-[1.32] text-[#2A222B] sm:text-4xl lg:text-[2.65rem]">
            พร้อมเข้าใช้งานระบบงานของทีมแล้วหรือยัง?
          </h2>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#projects"
              className="tf-btn-primary inline-flex min-h-[48px] items-center gap-2 px-7 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:text-base"
            >
              <span>ไปที่ศูนย์รวมระบบงาน</span>
            </a>
            <Link
              href="/admin"
              className="tf-btn-secondary inline-flex min-h-[48px] items-center gap-2 px-6 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:text-base"
            >
              <span>จัดการข้อมูลใน Admin</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Typeform Deep Plum-Charcoal Footer Bar */}
      <footer className="bg-[#2A222B] text-[#FAF9FB]">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-4 py-7 sm:flex-row sm:items-center sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D5CBD8] sm:text-sm">
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>กลับขึ้นด้านบน</span>
            </a>

            <Link
              href="/admin/login"
              className="inline-flex items-center gap-1.5 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
            >
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ผู้ดูแลระบบ</span>
            </Link>

            <span className="text-[#B8ABB9]">{footerText}</span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#FAF9FB] sm:text-sm">
            <Radio className="h-4 w-4 text-[#DFC4EB]" aria-hidden="true" />
            <span className="font-display">{siteTitle}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
