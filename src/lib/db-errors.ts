/**
 * Returns true when Prisma reports that a referenced database table does not
 * exist yet (`P2021`), such as before `prisma db push` is run on a target DB.
 */
export function isPrismaTableMissingError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2021"
  );
}

export const TEAM_MEMBER_TABLE_MISSING_MESSAGE =
  "ยังไม่ได้สร้างตาราง TeamMember ในฐานข้อมูล กรุณารันคำสั่ง npx prisma db push ก่อนใช้งาน";
