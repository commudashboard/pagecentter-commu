import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { assertSameOrigin } from "@/lib/security/csrf";

describe("CSRF origin enforcement (assertSameOrigin)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/commucenter",
      NODE_ENV: "test",
    };
    delete process.env.APP_ORIGIN;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  test("rejects mismatched Origin header on state-changing requests", () => {
    const request = new Request("https://commu.internal/api/admin/links", {
      method: "POST",
      headers: {
        host: "commu.internal",
        origin: "https://evil.attacker.example",
      },
    });

    const result = assertSameOrigin(request);
    expect(result.ok).toBe(false);
  });

  test("rejects literal null Origin header from sandboxed contexts", () => {
    const request = new Request("https://commu.internal/api/auth/login", {
      method: "POST",
      headers: {
        host: "commu.internal",
        origin: "null",
      },
    });

    const result = assertSameOrigin(request);
    expect(result.ok).toBe(false);
  });

  test("allows matching Origin against Host and x-forwarded-host", () => {
    const directReq = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(assertSameOrigin(directReq)).toEqual({ ok: true });

    const proxiedReq = new Request("http://127.0.0.1:3000/api/auth/login", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "commu-preview.vercel.app",
        "x-forwarded-proto": "https",
        origin: "https://commu-preview.vercel.app",
      },
    });
    expect(assertSameOrigin(proxiedReq)).toEqual({ ok: true });
  });

  test("allows matching Origin against APP_ORIGIN normalized to .origin", () => {
    process.env.APP_ORIGIN = "https://portal.office.local/subpath/";

    const request = new Request("http://10.0.0.12:3000/api/admin/settings", {
      method: "PATCH",
      headers: {
        host: "10.0.0.12:3000",
        origin: "https://portal.office.local",
      },
    });

    expect(assertSameOrigin(request)).toEqual({ ok: true });
  });

  test("allows matching Referer origin when Origin header is omitted", () => {
    const validRefererReq = new Request("https://commu.internal/api/auth/logout", {
      method: "POST",
      headers: {
        host: "commu.internal",
        referer: "https://commu.internal/admin?tab=security",
      },
    });
    expect(assertSameOrigin(validRefererReq)).toEqual({ ok: true });

    const evilRefererReq = new Request("https://commu.internal/api/auth/logout", {
      method: "POST",
      headers: {
        host: "commu.internal",
        referer: "https://evil.example/phish",
      },
    });
    expect(assertSameOrigin(evilRefererReq).ok).toBe(false);
  });

  test("rejects missing Origin and Referer headers on state-changing requests", () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      const request = new Request("https://commu.internal/api/admin/links", {
        method,
        headers: {
          host: "commu.internal",
        },
      });
      expect(assertSameOrigin(request).ok).toBe(false);
    }
  });

  test("allows GET requests without Origin or Referer, but rejects GET with mismatched Origin", () => {
    const normalGet = new Request("https://commu.internal/api/auth/me", {
      method: "GET",
      headers: {
        host: "commu.internal",
      },
    });
    expect(assertSameOrigin(normalGet)).toEqual({ ok: true });

    const crossOriginGet = new Request("https://commu.internal/api/auth/me", {
      method: "GET",
      headers: {
        host: "commu.internal",
        origin: "https://evil.example",
      },
    });
    expect(assertSameOrigin(crossOriginGet).ok).toBe(false);
  });
});
