import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getCurrentAdmin();
  if (!current) {
    return NextResponse.json(
      { authenticated: false, error: "กรุณาเข้าสู่ระบบผู้ดูแลระบบ" },
      { status: 401 },
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      admin: current.admin,
    },
    { status: 200 },
  );
}
