import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
}));

import { LoginForm } from "@/components/admin/LoginForm";

describe("Admin & Login Typeform Light redesign", () => {
  test("LoginForm renders full-viewport 50/50 Typeform Light editorial split layout with mobile-first form focus", () => {
    const html = renderToStaticMarkup(createElement(LoginForm));

    expect(html).toContain("admin-theme");
    expect(html).toContain("lg:grid-cols-12");
    expect(html).toContain("#F7EDFC");
    expect(html).toContain("#FAF9FB");
    expect(html).toContain("#2A222B");
    expect(html).toContain("font-serif");
    expect(html).toContain("tf-btn-primary");
    expect(html).toContain("กลับสู่หน้าพอร์ทัลหลัก");
    expect(html).toContain("เซสชันปลอดภัย 12 ชม.");
    expect(html).toContain("Magic Bytes");
    expect(html).toContain('id="admin-username"');
    expect(html).toContain('id="admin-password"');
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("เข้าสู่ระบบผู้ดูแลระบบ");
    // Desktop telemetry card hidden on mobile so form stays above the fold at 375px
    expect(html).toContain("hidden lg:block");
    // No legacy slate/cyan theme remnants
    expect(html).not.toContain("bg-slate-100");
    expect(html).not.toContain("bg-slate-900");
    expect(html).not.toContain("text-cyan-600");
  });
});
