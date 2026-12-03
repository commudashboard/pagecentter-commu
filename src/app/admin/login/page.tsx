import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { getCurrentAdmin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบผู้ดูแลระบบ | Communication_center Admin",
  description: "Admin authentication for Communication_center portal",
};

export default async function AdminLoginPage() {
  const current = await getCurrentAdmin();
  if (current) {
    redirect("/admin");
  }

  return <LoginForm />;
}
