import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { DEFAULT_SITE_SETTINGS } from "@/components/admin/helpers";

describe("SettingsManager featured video controls", () => {
  const noopProps = {
    onSettingsChange: vi.fn(),
    onNotify: vi.fn(),
    onUnauthorized: vi.fn(),
  };

  test("renders Featured Video section with Cloudinary 3-step guide when URL is empty", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: DEFAULT_SITE_SETTINGS,
      }),
    );
    expect(html).toContain("วิดีโอหลักหน้าเว็บ");
    expect(html).toContain("Cloudinary");
    expect(html).toContain("settings-featured-video-url");
    expect(html).toContain("เปิดแสดงโซนวิดีโอบนหน้าแรก");
    expect(html).toContain("เล่นวนซ้ำอัตโนมัติ");
  });

  test("shows amber notice when featured video is enabled without a URL", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: {
          ...DEFAULT_SITE_SETTINGS,
          featuredVideoEnabled: true,
          featuredVideoUrl: "",
        },
      }),
    );
    expect(html).toContain("ยังไม่ได้วางลิงก์วิดีโอ");
  });

  test("renders compact muted <video> preview using normalized Cloudinary playback and poster URLs when valid URL is set", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsManager, {
        ...noopProps,
        settings: {
          ...DEFAULT_SITE_SETTINGS,
          featuredVideoEnabled: true,
          featuredVideoUrl:
            "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mov?_a=BAMClq90",
        },
      }),
    );
    expect(html).toContain("<video");
    expect(html).toContain(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
    );
    expect(html).toContain(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1733412345/team/intro.jpg",
    );
  });
});
