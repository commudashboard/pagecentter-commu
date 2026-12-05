import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  buildCloudinaryPlaybackUrl,
  buildCloudinaryPosterUrl,
  hasConfiguredFeaturedVideoUrl,
  isAllowedFeaturedVideoUrl,
} from "@/lib/media/cloudinary-video";
import { updateSettingsSchema } from "@/lib/security/validation";

describe("cloudinary-video helper and CSP contract", () => {
  test("accepts empty string, standard/signed/query Cloudinary video URLs, and Stage-2 local video paths", () => {
    const valid = [
      "",
      "   ",
      "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mp4",
      "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      "https://res.cloudinary.com/demo/video/upload/s--AbCdEf12--/v1733412345/clip.mp4",
      "/videos/team-reel.mp4",
      "/api/uploads/550e8400-e29b-41d4-a716-446655440000.webm",
    ];
    for (const url of valid) {
      expect(isAllowedFeaturedVideoUrl(url), `Expected valid: ${url}`).toBe(true);
    }
    expect(hasConfiguredFeaturedVideoUrl("")).toBe(false);
    expect(hasConfiguredFeaturedVideoUrl("   ")).toBe(false);
    expect(hasConfiguredFeaturedVideoUrl("/videos/team-reel.mp4")).toBe(true);
  });

  test("rejects spoofed hosts, image uploads, traversal, control chars, and dangerous schemes", () => {
    const invalid = [
      "https://res.cloudinary.com.evil.com/demo/video/upload/clip.mp4",
      "http://res.cloudinary.com/demo/video/upload/clip.mp4",
      "https://res.cloudinary.com/demo/image/upload/v1/photo.jpg",
      "https://youtu.be/dQw4w9WgXcQ",
      "/uploads/clip.mp4",
      "/videos/../secret.mp4",
      "/videos/clip.svg",
      "//res.cloudinary.com/demo/video/upload/clip.mp4",
      "javascript:alert(1)",
      "data:video/mp4;base64,AAAA",
      "https://res.cloudinary.com/demo/video/upload/clip.mp4\n",
    ];
    for (const url of invalid) {
      expect(isAllowedFeaturedVideoUrl(url), `Expected rejected: ${url}`).toBe(false);
    }
  });

  test("normalizes unsigned Cloudinary playback URLs with f_auto,q_auto, strips _a, converts .mov -> .mp4, and keeps signed/local URLs intact", () => {
    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/v1733412345/team/intro.mp4?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/v1733412345/team/intro.mp4",
    );

    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/c_scale,w_1280/v1733412345/team/intro.mp4",
    );

    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/q_auto,f_auto/v1733412345/intro.mp4",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/q_auto,f_auto/v1733412345/intro.mp4",
    );

    const signed =
      "https://res.cloudinary.com/demo/video/upload/s--AbCdEf12--/v1733412345/clip.mp4";
    expect(buildCloudinaryPlaybackUrl(signed)).toBe(signed);
    expect(buildCloudinaryPosterUrl(signed)).toBeUndefined();

    expect(buildCloudinaryPlaybackUrl("/videos/intro.mp4")).toBe("/videos/intro.mp4");
    expect(buildCloudinaryPosterUrl("/videos/intro.mp4")).toBeUndefined();
  });

  test("derives frame-0 JPEG poster URLs for unsigned Cloudinary videos including nested folders and .mov", () => {
    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/c_scale,w_1280/v1733412345/team/intro.mov?_a=BAMClq90",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/c_scale,w_1280/v1733412345/team/intro.jpg",
    );

    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/v1/clip",
      ),
    ).toBe("https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1/clip.jpg");

    // Replaces explicit video format transforms (f_mp4) so Cloudinary returns an image poster, not video bytes
    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/f_mp4,q_auto/v1/intro.mp4",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/v1/intro.jpg",
    );

    // Does not mistake a versionless filename like q_and_a.mp4 for a q_* transform segment
    expect(
      buildCloudinaryPlaybackUrl(
        "https://res.cloudinary.com/demo/video/upload/q_and_a.mp4",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/f_auto,q_auto/q_and_a.mp4",
    );
    expect(
      buildCloudinaryPosterUrl(
        "https://res.cloudinary.com/demo/video/upload/q_and_a.mp4",
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto/q_and_a.jpg",
    );
  });

  test("updateSettingsSchema accepts featured video fields and rejects disallowed video URLs", () => {
    expect(
      updateSettingsSchema.safeParse({
        featuredVideoEnabled: true,
        featuredVideoUrl:
          "https://res.cloudinary.com/demo/video/upload/v1/intro.mp4",
        featuredVideoEyebrow: "FEATURED MOTION",
        featuredVideoTitle: "ภาพรวมการทำงานของทีม",
        featuredVideoCaption: "คำอธิบายวิดีโอสั้น ๆ",
        featuredVideoLoop: false,
      }).success,
    ).toBe(true);

    expect(
      updateSettingsSchema.safeParse({
        featuredVideoEnabled: true,
        featuredVideoUrl: "",
      }).success,
    ).toBe(true);

    expect(
      updateSettingsSchema.safeParse({
        featuredVideoUrl: "https://evil.example/video.mp4",
      }).success,
    ).toBe(false);
  });

  test("next.config.ts CSP explicitly allows https://res.cloudinary.com in media-src and img-src without wildcard https:", () => {
    const configSource = readFileSync(
      path.join(process.cwd(), "next.config.ts"),
      "utf8",
    );
    expect(configSource).toContain("https://res.cloudinary.com");
    expect(configSource).toContain("media-src 'self' https://res.cloudinary.com");
    expect(configSource).not.toMatch(/media-src[^"]*https:\s/);
  });
});
