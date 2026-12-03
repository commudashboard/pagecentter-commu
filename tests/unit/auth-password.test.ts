import { describe, expect, test } from "vitest";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/password";

describe("password hashing", () => {
  test("produces scrypt$salt$hash format with a unique random salt per call", async () => {
    const hashA = await hashPassword("correct-horse-battery-staple");
    const hashB = await hashPassword("correct-horse-battery-staple");

    expect(hashA).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(hashB).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(hashA).not.toBe(hashB);
  });

  test("verifyPassword returns true on matching password and false on mismatch", async () => {
    const storedHash = await hashPassword("SuperSecret!2026");

    await expect(verifyPassword("SuperSecret!2026", storedHash)).resolves.toBe(
      true,
    );
    await expect(verifyPassword("WrongPassword!2026", storedHash)).resolves.toBe(
      false,
    );
  });

  test("verifyPassword returns false without throwing on malformed stored hashes", async () => {
    const malformedHashes = [
      "",
      "plain-text",
      "bcrypt$abcd$1234",
      "scrypt$not-hex$1234",
      "scrypt$00112233445566778899aabbccddeeff$short",
      "scrypt$00112233445566778899aabbccddeeff$1234$extra",
    ];

    for (const badHash of malformedHashes) {
      await expect(verifyPassword("anything", badHash)).resolves.toBe(false);
    }
  });

  test("DUMMY_PASSWORD_HASH is valid scrypt format and rejects arbitrary passwords without throwing", async () => {
    expect(DUMMY_PASSWORD_HASH).toMatch(
      /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/,
    );
    await expect(
      verifyPassword("admin", DUMMY_PASSWORD_HASH),
    ).resolves.toBe(false);
    await expect(verifyPassword("", DUMMY_PASSWORD_HASH)).resolves.toBe(
      false,
    );
  });
});
