"use client";

import { useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { extractApiError, type AdminIdentity } from "./helpers";

interface SecurityManagerProps {
  admin: AdminIdentity;
  onNotify: (tone: "success" | "error", message: string) => void;
  onUnauthorized: () => void;
  onLogout: () => Promise<void>;
  loggingOut: boolean;
}

const MIN_PASSWORD_LENGTH = 10;

export function SecurityManager({
  admin,
  onNotify,
  onUnauthorized,
  onLogout,
  loggingOut,
}: SecurityManagerProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const lengthError =
    newPassword.length > 0 && newPassword.length < MIN_PASSWORD_LENGTH
      ? `รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`
      : null;
  const mismatchError =
    confirmPassword.length > 0 && newPassword !== confirmPassword
      ? "ยืนยันรหัสผ่านใหม่ไม่ตรงกัน"
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    if (!currentPassword) {
      onNotify("error", "กรุณากรอกรหัสผ่านปัจจุบัน");
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      onNotify(
        "error",
        `รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
      );
      return;
    }

    if (newPassword.trim().length === 0) {
      onNotify("error", "รหัสผ่านใหม่ต้องไม่ใช่ช่องว่างทั้งหมด");
      return;
    }

    if (newPassword !== confirmPassword) {
      onNotify("error", "ยืนยันรหัสผ่านใหม่ไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(
          "error",
          extractApiError(payload, "ไม่สามารถเปลี่ยนรหัสผ่านได้"),
        );
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onNotify(
        "success",
        "เปลี่ยนรหัสผ่านสำเร็จ และยกเลิกเซสชันที่เปิดค้างไว้ในเครื่องอื่นแล้ว",
      );
    } catch {
      onNotify("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อเปลี่ยนรหัสผ่านได้");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Left Column (7 cols): Change Password Card */}
      <section className="rounded-[24px] border border-[#E5E1E5] bg-white p-6 shadow-[0_12px_34px_-22px_rgba(42,34,43,0.16)] sm:p-7 xl:col-span-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF0] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F3E6F8] text-[#8A45A3]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#2A222B]">
                เปลี่ยนรหัสผ่านผู้ดูแลระบบ
              </h2>
              <p className="text-xs text-[#5E5560]">
                รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย {MIN_PASSWORD_LENGTH}{" "}
                ตัวอักษร
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="tf-btn-secondary inline-flex min-h-[44px] md:min-h-[40px] cursor-pointer items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
          >
            {showPasswords ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ซ่อนรหัสผ่าน
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                แสดงรหัสผ่าน
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="security-current-password"
              className="block text-sm font-medium text-[#2A222B]"
            >
              รหัสผ่านปัจจุบัน
            </label>
            <input
              id="security-current-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={submitting}
              className="min-h-[46px] w-full rounded-xl border border-[#D5CED7] bg-white px-4 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:bg-[#F5F3F6]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="security-new-password"
              className="block text-sm font-medium text-[#2A222B]"
            >
              รหัสผ่านใหม่ (อย่างน้อย {MIN_PASSWORD_LENGTH} ตัวอักษร)
            </label>
            <input
              id="security-new-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={submitting}
              className="min-h-[46px] w-full rounded-xl border border-[#D5CED7] bg-white px-4 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:bg-[#F5F3F6]"
            />
            {lengthError && (
              <p className="text-xs font-medium text-[#B45309]">
                {lengthError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="security-confirm-password"
              className="block text-sm font-medium text-[#2A222B]"
            >
              ยืนยันรหัสผ่านใหม่
            </label>
            <input
              id="security-confirm-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              className="min-h-[46px] w-full rounded-xl border border-[#D5CED7] bg-white px-4 py-2.5 text-sm text-[#2A222B] transition-colors hover:border-[#A25FBA] focus:border-[#8A45A3] focus:outline-none focus:ring-2 focus:ring-[#8A45A3]/20 disabled:bg-[#F5F3F6]"
            />
            {mismatchError && (
              <p className="text-xs font-medium text-[#BE123C]">
                {mismatchError}
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="tf-btn-primary inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>กำลังอัปเดตรหัสผ่าน...</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>บันทึกรหัสผ่านใหม่</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Right Column (5 cols): Deep Plum Active Session + Sign Out */}
      <div className="space-y-5 xl:col-span-5">
        <section className="overflow-hidden rounded-[24px] border border-[#2A222B]/12 bg-[#2A222B] p-6 text-[#FAF9FB] shadow-[0_24px_54px_-24px_rgba(42,34,43,0.42)]">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xs font-semibold tracking-[0.08em] text-[#DFC4EB] uppercase">
              ACTIVE ADMIN SESSION
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#FAF9FB]">
              <span className="h-2 w-2 rounded-full bg-[#30C963]" />
              <span>Authenticated</span>
            </span>
          </div>

          <div className="mt-5 flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#DFC4EB]">
              <UserCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-white">
                ข้อมูลผู้ดูแลระบบที่เข้าสู่ระบบ
              </h3>
              <p className="mt-0.5 truncate text-sm text-[#D5CBD8]">
                ชื่อผู้ใช้:{" "}
                <span className="font-semibold text-white">
                  {admin.username}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-white/[0.08] p-4 text-xs leading-relaxed text-[#EFEBF0]">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE68A]"
                aria-hidden="true"
              />
              <p>
                เมื่อเปลี่ยนรหัสผ่านสำเร็จ
                ระบบจะยกเลิกเซสชันทั้งหมดที่ค้างอยู่บนอุปกรณ์หรือเบราว์เซอร์อื่นโดยอัตโนมัติเพื่อความปลอดภัย
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-[24px] border border-[#FECDD3] bg-white p-6 shadow-[0_10px_28px_-22px_rgba(190,18,60,0.18)]">
          <h3 className="text-base font-semibold text-[#2A222B]">
            ออกจากระบบ (Sign Out)
          </h3>
          <p className="mt-1 text-sm leading-[1.6] text-[#5E5560]">
            ยกเลิกเซสชันปัจจุบันบนเบราว์เซอร์นี้ทันทีเมื่อใช้งานเสร็จสิ้น
          </p>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="mt-4 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-2.5 text-sm font-semibold text-[#BE123C] transition-colors hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loggingOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>กำลังออกจากระบบ...</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>ออกจากระบบทันที</span>
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
