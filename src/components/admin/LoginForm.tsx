"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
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
            ? Number((payload as { retryAfterSeconds?: unknown }).retryAfterSeconds)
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
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            กลับสู่หน้าพอร์ทัลหลัก
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-600" aria-hidden="true" />
            Protected Admin
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70">
          <div className="border-b border-slate-200 bg-slate-900 px-6 py-6 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/30">
                <Radio className="h-5 w-5 text-cyan-300" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">
                  Communication_center Admin
                </h1>
                <p className="text-xs text-slate-300">
                  ระบบจัดการพอร์ทัล ลิงก์โปรเจกต์ และผลงานทีม
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-6" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium">{errorMessage}</p>
                  {lockoutSeconds > 0 && (
                    <p className="text-xs text-rose-700">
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
                className="block text-sm font-medium text-slate-700"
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
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs transition-colors focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 disabled:bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-slate-700"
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
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs transition-colors focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 disabled:bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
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
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  กำลังตรวจสอบสิทธิ์...
                </>
              ) : lockoutSeconds > 0 ? (
                <>
                  <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                  ระงับชั่วคราว ({lockoutSeconds} วินาที)
                </>
              ) : (
                <>
                  <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                  เข้าสู่ระบบผู้ดูแลระบบ
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          เฉพาะผู้ดูแลระบบที่ได้รับอนุญาตเท่านั้น · ระบบจำกัดการลองรหัสผ่านผิดพลาดอัตโนมัติ
        </p>
      </div>
    </div>
  );
}
