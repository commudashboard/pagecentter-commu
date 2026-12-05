import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  ShowcaseLightbox,
  type ShowcaseLightboxItem,
} from "@/components/portal/ShowcaseLightbox";

describe("ShowcaseLightbox", () => {
  const sampleItem: ShowcaseLightboxItem = {
    id: "show-1",
    title: "ศูนย์ปฏิบัติการสื่อสาร (Command Operations)",
    caption: "ประสานงานและติดตามสถานะระบบสื่อสารภายในองค์กรอย่างต่อเนื่อง",
    category: "Operations",
    imageUrl: "/placeholders/showcase-1.svg",
    resolvedImageSrc: "/placeholders/showcase-1.svg",
    sortOrder: 1,
    isVisible: true,
    displayIndex: 0,
    totalCount: 3,
  };

  test("renders nothing when item is null", () => {
    const html = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: null,
        onClose: vi.fn(),
      }),
    );
    expect(html).toBe("");
  });

  test("renders accessible modal dialog, full uncropped image, metadata, and 48px circular Apple close button", () => {
    const html = renderToStaticMarkup(
      createElement(ShowcaseLightbox, {
        item: sampleItem,
        onClose: vi.fn(),
      }),
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="showcase-lightbox-title"');
    expect(html).toContain('src="/placeholders/showcase-1.svg"');
    expect(html).toContain("object-contain");
    expect(html).toContain("ศูนย์ปฏิบัติการสื่อสาร (Command Operations)");
    expect(html).toContain("Operations");
    expect(html).toContain("01 / 03");
    expect(html).toContain('aria-label="ปิดหน้าต่างรูปภาพ"');
    expect(html).toContain("min-h-[48px]");
    expect(html).toContain("min-w-[48px]");
    expect(html).toContain("rounded-full");
  });
});
