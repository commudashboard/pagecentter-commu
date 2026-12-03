import { afterEach, describe, expect, test } from "vitest";
import { getEnv, parseEnv } from "@/lib/env";

const BASE_ENV = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
};

describe("env parser", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test("defaults STORAGE_DRIVER to local and COOKIE_SECURE to true in production", () => {
    const env = parseEnv({
      ...BASE_ENV,
      NODE_ENV: "production",
    });

    expect(env.STORAGE_DRIVER).toBe("local");
    expect(env.LOCAL_UPLOAD_DIR).toBe("./uploads");
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.DATABASE_URL).toBe(BASE_ENV.DATABASE_URL);
  });

  test("allows COOKIE_SECURE=false override for internal LAN", () => {
    const env = parseEnv({
      ...BASE_ENV,
      NODE_ENV: "production",
      COOKIE_SECURE: "false",
    });

    expect(env.COOKIE_SECURE).toBe(false);
  });

  test("rejects vercel-blob driver when BLOB_READ_WRITE_TOKEN is missing", () => {
    expect(() =>
      parseEnv({
        ...BASE_ENV,
        STORAGE_DRIVER: "vercel-blob",
      }),
    ).toThrow(/BLOB_READ_WRITE_TOKEN/);
  });

  test("accepts vercel-blob driver when BLOB_READ_WRITE_TOKEN is provided", () => {
    const env = parseEnv({
      ...BASE_ENV,
      STORAGE_DRIVER: "vercel-blob",
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_test_token",
    });

    expect(env.STORAGE_DRIVER).toBe("vercel-blob");
    expect(env.BLOB_READ_WRITE_TOKEN).toBe("vercel_blob_rw_test_token");
  });

  test("defaults COOKIE_SECURE to false outside production and rejects missing DATABASE_URL", () => {
    const devEnv = parseEnv({
      ...BASE_ENV,
      NODE_ENV: "development",
    });
    expect(devEnv.COOKIE_SECURE).toBe(false);

    expect(() =>
      parseEnv({
        NODE_ENV: "development",
      }),
    ).toThrow(/DATABASE_URL/);
  });

  test("getEnv reads and validates current process.env", () => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: BASE_ENV.DATABASE_URL,
      NODE_ENV: "test",
      LOCAL_UPLOAD_DIR: "/app/uploads",
      APP_ORIGIN: "https://commu.example.com",
    };

    const env = getEnv();
    expect(env.LOCAL_UPLOAD_DIR).toBe("/app/uploads");
    expect(env.APP_ORIGIN).toBe("https://commu.example.com");
  });
});
