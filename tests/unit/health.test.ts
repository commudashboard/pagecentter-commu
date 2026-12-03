import { beforeEach, describe, expect, test, vi } from "vitest";

const { mockQueryRaw } = vi.hoisted(() => ({
  mockQueryRaw: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $queryRaw: mockQueryRaw,
  },
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  beforeEach(() => {
    mockQueryRaw.mockReset();
  });

  test("GET /api/health returns 200 { status: 'ok' } when DB query succeeds", async () => {
    mockQueryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok" });
    expect(mockQueryRaw).toHaveBeenCalledTimes(1);
  });

  test("GET /api/health returns 503 { status: 'error' } without leaking stack trace when DB fails", async () => {
    const sensitiveError = new Error(
      "FATAL: password authentication failed for postgresql://admin:supersecret@10.0.0.5:5432/commu",
    );
    sensitiveError.stack = "Error: FATAL\n    at Pool.query (/app/node_modules/pg/lib/index.js:42:11)";
    mockQueryRaw.mockRejectedValueOnce(sensitiveError);

    const response = await GET();
    const rawText = await response.text();

    expect(response.status).toBe(503);
    expect(JSON.parse(rawText)).toEqual({ status: "error" });
    expect(rawText).not.toContain("supersecret");
    expect(rawText).not.toContain("FATAL");
    expect(rawText).not.toContain("Pool.query");
  });
});
