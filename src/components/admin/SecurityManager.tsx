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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Change Password Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                เปลี่ยนรหัสผ่านผู้ดูแลระบบ
              </h2>
              <p className="text-xs text-slate-500">
                รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย {MIN_PASSWORD_LENGTH} ตัวอักษร
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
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
              className="block text-sm font-medium text-slate-700"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="security-new-password"
              className="block text-sm font-medium text-slate-700"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 disabled:bg-slate-50"
            />
            {lengthError && (
              <p className="text-xs font-medium text-amber-700">{lengthError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="security-confirm-password"
              className="block text-sm font-medium text-slate-700"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/20 disabled:bg-slate-50"
            />
            {mismatchError && (
              <p className="text-xs font-medium text-rose-600">
                {mismatchError}
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  กำลังอัปเดตรหัสผ่าน...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  บันทึกรหัสผ่านใหม่
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Session & Sign Out Card */}
      <div className="space-y-5 lg:col-span-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                ข้อมูลผู้ดูแลระบบที่เข้าสู่ระบบ
              </h3>
              <p className="text-sm text-slate-600">
                ชื่อผู้ใช้:{" "}
                <span className="font-semibold text-slate-900">
                  {admin.username}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900">
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <p>
                เมื่อเปลี่ยนรหัสผ่านสำเร็จ ระบบจะยกเลิกเซสชันทั้งหมดที่ค้างอยู่บนอุปกรณ์หรือเบราว์เซอร์อื่นโดยอัตโนมัติเพื่อความปลอดภัย
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-xs">
          <h3 className="text-base font-semibold text-slate-900">
            ออกจากระบบ (Sign Out)
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            ยกเลิกเซสชันปัจจุบันบนเบราว์เซอร์นี้ทันทีเมื่อใช้งานเสร็จสิ้น
          </p>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loggingOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                กำลังออกจากระบบ...
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                ออกจากระบบทันที
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
