import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/guard";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { revokeOtherSessions } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "กรุณากรอกรหัสผ่านปัจจุบัน").max(1024),
  newPassword: z
    .string()
    .min(10, "รหัสผ่านใหม่ต้องมีอย่างน้อย 10 ตัวอักษร")
    .max(1024)
    .refine((value) => value.trim().length > 0, {
      message: "รหัสผ่านใหม่ต้องไม่ใช่ช่องว่างทั้งหมด",
    }),
});

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (auth instanceof NextResponse) {
    return auth;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "รูปแบบข้อมูลไม่ถูกต้อง" },
      { status: 400 },
    );
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "ข้อมูลรหัสผ่านไม่ถูกต้อง";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const adminUser = await prisma.adminUser.findUnique({
    where: { id: auth.admin.id },
    select: {
      id: true,
      passwordHash: true,
    },
  });

  if (!adminUser) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบผู้ดูแลระบบ" },
      { status: 401 },
    );
  }

  const currentValid = await verifyPassword(
    parsed.data.currentPassword,
    adminUser.passwordHash,
  );
  if (!currentValid) {
    return NextResponse.json(
      { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" },
      { status: 400 },
    );
  }

  const newPasswordHash = await hashPassword(parsed.data.newPassword);
  await prisma.adminUser.update({
    where: { id: adminUser.id },
    data: { passwordHash: newPasswordHash },
  });

  await revokeOtherSessions(adminUser.id, auth.sessionId);

  return NextResponse.json({ ok: true }, { status: 200 });
}
