"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  LockKeyhole,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { extractApiError } from "./helpers";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  useEffect(() => {
    if (lockoutSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting || lockoutSeconds > 0) {
      return;
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setErrorMessage("กรุณากรอกชื่อผู้ใช้และรหัสผ่าน");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: trimmedUsername,
          password,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);

      if (response.status === 429) {
        const retryHeader = Number(response.headers.get("Retry-After") ?? "0");
        const payloadRetry =
          typeof payload === "object" &&
          payload !== null &&
          "retryAfterSeconds" in payload
            ? Number(
                (payload as { retryAfterSeconds?: unknown }).retryAfterSeconds,
              )
            : 0;
        const seconds = Math.max(
          1,
          Number.isFinite(payloadRetry) && payloadRetry > 0
            ? Math.ceil(payloadRetry)
            : Number.isFinite(retryHeader) && retryHeader > 0
              ? Math.ceil(retryHeader)
              : 60,
        );
        setLockoutSeconds(seconds);
        setErrorMessage(
          extractApiError(
            payload,
            `พยายามเข้าสู่ระบบผิดพลาดหลายครั้ง กรุณารอ ${seconds} วินาทีแล้วลองใหม่อีกครั้ง`,
          ),
        );
        return;
      }

      if (!response.ok) {
        setErrorMessage(
          extractApiError(payload, "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"),
        );
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage(
        "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบเครือข่ายแล้วลองใหม่อีกครั้ง",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin-theme min-h-screen w-full bg-[#FAF9FB] text-[#2A222B] lg:grid lg:grid-cols-12">
      {/* Left Column: Typeform Lavender Editorial Brand Panel */}
      <aside className="relative overflow-hidden bg-[#F7EDFC] px-5 py-6 sm:px-8 sm:py-8 lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12 xl:px-16 xl:py-14">
        {/* Diagonal soft-white geometric spotlight echoing public portal Hero */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1118 602"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full text-[#FAF9FB]"
          fill="currentColor"
        >
          <path d="M56 32C56 14.3269 70.3269 0 88 0H392C412 0 432 4 452 10L1044 176C1086 188 1118 224 1118 270V534C1118 571.555 1087.56 602 1050 602H592C566 602 541 590 524 570L98 202C71 178 56 144 56 108V32Z" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E5E1E5] bg-white/90 px-3.5 py-2 text-sm font-medium text-[#2A222B] shadow-[0_2px_10px_rgba(42,34,43,0.04)] transition-colors hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
          >
            <ArrowLeft className="h-4 w-4 text-[#8A45A3]" aria-hidden="true" />
            <span>กลับสู่หน้าพอร์ทัลหลัก</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1E5] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#5E5560] lg:hidden">
            <ShieldCheck
              className="h-3.5 w-3.5 text-[#8A45A3]"
              aria-hidden="true"
            />
            Protected Admin
          </span>
        </div>

        <div className="relative z-10 mt-6 lg:my-auto lg:py-10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2A222B] text-white shadow-sm">
              <Radio className="h-5 w-5 text-[#DFC4EB]" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                ADMIN COMMAND STUDIO
              </p>
              <p className="font-display text-base font-bold text-[#2A222B]">
                Communication_center
              </p>
            </div>
          </div>

          <h1 className="mt-5 font-display text-[1.85rem] font-semibold leading-[1.28] text-[#2A222B] sm:text-[2.45rem] sm:leading-[1.24] lg:text-[3.05rem] lg:leading-[1.22]">
            จัดการพอร์ทัลและสื่อสารทีมได้จากจุดเดียว
          </h1>

          <p className="mt-3 hidden max-w-lg text-sm leading-[1.65] text-[#5E5560] sm:block sm:text-base">
            อัปเดตลิงก์ระบบงาน อัปโหลดรูปผลงานทีม สลับแถบประกาศด่วน
            และดูแลวิดีโอหน้าแรกของทีม Communication Center ได้แบบเรียลไทม์
          </p>
        </div>

        {/* Desktop-only Deep Plum Security Telemetry Card (hidden on mobile so login stays above the fold) */}
        <div className="relative z-10 hidden lg:block">
          <div className="overflow-hidden rounded-[24px] border border-[#2A222B]/12 bg-[#2A222B] p-6 text-[#FAF9FB] shadow-[0_26px_60px_-24px_rgba(42,34,43,0.38)]">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#DFC4EB] uppercase">
                SECURITY TELEMETRY
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#FAF9FB]">
                <span className="h-2 w-2 rounded-full bg-[#30C963]" />
                <span>Protected</span>
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/[0.07] p-3.5">
                <Clock
                  className="h-4 w-4 text-[#DFC4EB]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-white">
                  เซสชันปลอดภัย 12 ชม.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#D5CBD8]">
                  HttpOnly Cookie + ตัดเซสชันอื่นเมื่อเปลี่ยนรหัส
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.07] p-3.5">
                <LockKeyhole
                  className="h-4 w-4 text-[#DFC4EB]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-white">
                  จำกัดลองรหัสอัตโนมัติ
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#D5CBD8]">
                  ระบบ Rate Limit ป้องกันการลองรหัสผ่านซ้ำ
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.07] p-3.5">
                <FileCheck2
                  className="h-4 w-4 text-[#DFC4EB]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-semibold text-white">
                  ตรวจไฟล์ Magic Bytes
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#D5CBD8]">
                  รองรับเฉพาะ JPG / PNG / WebP ≤ 4 MB
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Column: Clean Elevated Login Form Workspace */}
      <main className="flex flex-col items-center justify-center bg-[#FAF9FB] px-4 py-8 sm:px-8 sm:py-12 lg:col-span-6 lg:px-12 xl:px-16">
        <div className="w-full max-w-lg">
          <div className="rounded-[28px] border border-[#E5E1E5] bg-white p-6 shadow-[0_24px_60px_-28px_rgba(42,34,43,0.16)] sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E6F8] px-3 py-1 text-xs font-semibold text-[#7A3B91]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Protected Admin Access
              </span>
              <span className="font-display text-xs font-medium text-[#5E5560]">
                /admin
              </span>
            </div>

            <div className="mt-5">
              <h2 className="font-display text-[1.7rem] font-semibold leading-[1.28] text-[#2A222B] sm:text-[1.95rem]">
                เข้าสู่ระบบผู้ดูแลระบบ
              </h2>
              <p className="mt-1.5 text-sm leading-[1.6] text-[#5E5560]">
                กรอกชื่อผู้ใช้และรหัสผ่านผู้ดูแลระบบเพื่อเข้าสู่หน้าจัดการพอร์ทัล
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-6 space-y-5"
              noValidate
            >
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3.5 text-sm text-[#9F1239]"
                >
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#BE123C]"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-semibold leading-relaxed">
                      {errorMessage}
                    </p>
                    {lockoutSeconds > 0 && (
                      <p className="text-xs text-[#BE123C]">
                        เหลือเวลารอปลดล็อกอีกประมาณ{" "}
                        <span className="font-semibold tabular-nums">
                          {lockoutSeconds}
                        </span>{" "}
                        วินาที
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-username"
                  className="block text-sm font-medium text-[#2A222B]"
                >
                  ชื่อผู้ใช้ผู้ดูแลระบบ
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={submitting}
                  placeholder="กรอกชื่อผู้ใช้"
                  className="min-h-[48px] w-full rounded-xl border border-[#D5CED7] bg-white px-4 py-3 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:cursor-not-allowed disabled:bg-[#F5F3F6]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-medium text-[#2A222B]"
                >
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={submitting}
                    placeholder="กรอกรหัสผ่าน"
                    className="min-h-[48px] w-full rounded-xl border border-[#D5CED7] bg-white py-3 pr-12 pl-4 text-sm text-[#2A222B] placeholder:text-[#8A7F8D] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:cursor-not-allowed disabled:bg-[#F5F3F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                    className="absolute inset-y-0 right-1 my-auto flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || lockoutSeconds > 0}
                className="tf-btn-primary flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 px-5 py-3 text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>กำลังตรวจสอบสิทธิ์...</span>
                  </>
                ) : lockoutSeconds > 0 ? (
                  <>
                    <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    <span className="tabular-nums">
                      ระงับชั่วคราว ({lockoutSeconds} วินาที)
                    </span>
                  </>
                ) : (
                  <>
                    <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    <span>เข้าสู่ระบบผู้ดูแลระบบ</span>
                  </>
                )}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-xs leading-relaxed text-[#5E5560]">
            เฉพาะผู้ดูแลระบบที่ได้รับอนุญาตเท่านั้น ·
            ระบบจำกัดการลองรหัสผ่านผิดพลาดอัตโนมัติ
          </p>
        </div>
      </main>
    </div>
  );
}
