import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  FeaturedVideoSection,
  resolveFeaturedVideoMedia,
  shouldAutoplayVideo,
} from "@/components/portal/FeaturedVideoSection";
import { Navbar } from "@/components/portal/Navbar";
import { DEFAULT_PORTAL_SITE_SETTING } from "@/lib/portal-data";

describe("FeaturedVideoSection and Navbar conditional #video link", () => {
  test("auto-hides completely when disabled or when URL is empty/invalid", () => {
    expect(resolveFeaturedVideoMedia(DEFAULT_PORTAL_SITE_SETTING)).toEqual({
      active: false,
    });

    const disabledHtml = renderToStaticMarkup(
      createElement(FeaturedVideoSection, {
        settings: DEFAULT_PORTAL_SITE_SETTING,
      }),
    );
    expect(disabledHtml).toBe("");

    const emptyUrlHtml = renderToStaticMarkup(
      createElement(FeaturedVideoSection, {
        settings: {
          ...DEFAULT_PORTAL_SITE_SETTING,
          featuredVideoEnabled: true,
          featuredVideoUrl: "",
        },
      }),
    );
    expect(emptyUrlHtml).toBe("");
  });

  test("renders Apple-style muted inline <video> with preload=none, frame-0 poster, and accessible 44px controls when active", () => {
    const activeSettings = {
      ...DEFAULT_PORTAL_SITE_SETTING,
      featuredVideoEnabled: true,
      featuredVideoUrl:
        "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mov?_a=BAMClq90",
      featuredVideoEyebrow: "FEATURED MOTION",
      featuredVideoTitle: "เบื้องหลังศูนย์ปฏิบัติการสื่อสาร",
      featuredVideoCaption: "ชมภาพรวมการทำงานของทีม Communication Center",
      featuredVideoLoop: true,
    };

    const resolved = resolveFeaturedVideoMedia(activeSettings);
    expect(resolved).toEqual({
      active: true,
      playbackUrl:
        "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
      posterUrl:
        "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1733412345/team/intro.jpg",
    });

    const html = renderToStaticMarkup(
      createElement(FeaturedVideoSection, { settings: activeSettings }),
    );
    expect(html).toContain('id="video"');
    expect(html).toContain("เบื้องหลังศูนย์ปฏิบัติการสื่อสาร");
    expect(html).toContain('preload="none"');
    expect(html.toLowerCase()).toContain("playsinline");
    expect(html).toContain("so_0,f_auto,q_auto/v1733412345/team/intro.jpg");
    expect(html).toContain("เปิดเสียงวิดีโอ");
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("min-w-[44px]");
  });

  test("shouldAutoplayVideo enforces reduced-motion, manual-pause, ended, and error guards", () => {
    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(true);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: true,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: true,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: false,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: false,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: true,
        hasError: false,
      }),
    ).toBe(false);

    expect(
      shouldAutoplayVideo({
        inView: true,
        prefersReducedMotion: false,
        userPaused: false,
        hasEnded: false,
        hasError: true,
      }),
    ).toBe(false);
  });

  test("Navbar includes #video link only when showVideoNav is true", () => {
    const withoutVideo = renderToStaticMarkup(
      createElement(Navbar, {
        siteTitle: "Communication_center",
        showVideoNav: false,
      }),
    );
    expect(withoutVideo).not.toContain('href="#video"');

    const withVideo = renderToStaticMarkup(
      createElement(Navbar, {
        siteTitle: "Communication_center",
        showVideoNav: true,
      }),
    );
    expect(withVideo).toContain('href="#video"');
    expect(withVideo).toContain("วิดีโอ");
  });
});
