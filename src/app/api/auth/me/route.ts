import { getCurrentAdmin } from "@/lib/auth/session";
import { adminJson } from "@/lib/http/admin-api";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getCurrentAdmin();
  if (!current) {
    return adminJson(
      { authenticated: false, error: "กรุณาเข้าสู่ระบบผู้ดูแลระบบ" },
      401,
    );
  }

  return adminJson(
    {
      authenticated: true,
      admin: current.admin,
    },
    200,
  );
}
