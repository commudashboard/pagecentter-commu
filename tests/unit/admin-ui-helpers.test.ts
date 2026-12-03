import { describe, expect, test } from "vitest";
import { MAX_UPLOAD_BYTES } from "@/lib/security/upload-constants";
import {
  extractApiError,
  formatFileSize,
  getShowcaseSideMap,
  moveItemOrder,
  reorderItemsByIds,
  validateClientImageFile,
} from "@/components/admin/helpers";

describe("admin UI helpers", () => {
  test("rejects files > 4 MB and non JPG/PNG/WebP before upload request", () => {
    const validJpg = validateClientImageFile({
      name: "team-ops.jpg",
      type: "image/jpeg",
      size: 1024 * 500,
    });
    expect(validJpg).toEqual({ ok: true });

    const validExactLimit = validateClientImageFile({
      name: "exact-limit.png",
      type: "image/png",
      size: MAX_UPLOAD_BYTES,
    });
    expect(validExactLimit).toEqual({ ok: true });

    const validWebpNoMime = validateClientImageFile({
      name: "banner.webp",
      type: "",
      size: 2048,
    });
    expect(validWebpNoMime).toEqual({ ok: true });

    const validUpperJpeg = validateClientImageFile({
      name: "TEAM-PHOTO.JPEG",
      type: "image/jpeg",
      size: 4096,
    });
    expect(validUpperJpeg).toEqual({ ok: true });

    const oversized = validateClientImageFile({
      name: "huge.png",
      type: "image/png",
      size: MAX_UPLOAD_BYTES + 1,
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.code).toBe("TOO_LARGE");
    }

    const emptyFile = validateClientImageFile({
      name: "empty.jpg",
      type: "image/jpeg",
      size: 0,
    });
    expect(emptyFile.ok).toBe(false);
    if (!emptyFile.ok) {
      expect(emptyFile.code).toBe("INVALID_TYPE");
    }

    const svgByMime = validateClientImageFile({
      name: "diagram.svg",
      type: "image/svg+xml",
      size: 1024,
    });
    expect(svgByMime.ok).toBe(false);
    if (!svgByMime.ok) {
      expect(svgByMime.code).toBe("INVALID_TYPE");
    }

    const spoofedSvgExtension = validateClientImageFile({
      name: "payload.svg",
      type: "image/jpeg",
      size: 1024,
    });
    expect(spoofedSvgExtension.ok).toBe(false);
    if (!spoofedSvgExtension.ok) {
      expect(spoofedSvgExtension.code).toBe("INVALID_TYPE");
    }

    const pdfFile = validateClientImageFile({
      name: "manual.pdf",
      type: "application/pdf",
      size: 1024,
    });
    expect(pdfFile.ok).toBe(false);
    if (!pdfFile.ok) {
      expect(pdfFile.code).toBe("INVALID_TYPE");
    }
  });

  test("moveItemOrder moves item up/down cleanly without mutating original array", () => {
    const original = [
      { id: "a", title: "One" },
      { id: "b", title: "Two" },
      { id: "c", title: "Three" },
    ];
    const snapshot = original.map((item) => ({ ...item }));

    const movedUp = moveItemOrder(original, "b", "up");
    expect(movedUp.map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(movedUp).not.toBe(original);
    expect(original).toEqual(snapshot);

    const movedDown = moveItemOrder(original, "b", "down");
    expect(movedDown.map((i) => i.id)).toEqual(["a", "c", "b"]);
    expect(original).toEqual(snapshot);

    // Boundary checks: first up and last down stay unchanged (new array reference)
    const firstUp = moveItemOrder(original, "a", "up");
    expect(firstUp.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(firstUp).not.toBe(original);

    const lastDown = moveItemOrder(original, "c", "down");
    expect(lastDown.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(lastDown).not.toBe(original);

    // Unknown ID leaves order intact
    const unknown = moveItemOrder(original, "missing", "up");
    expect(unknown.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  test("getShowcaseSideMap assigns alternating left/right labels only across visible items", () => {
    const sideMap = getShowcaseSideMap([
      { id: "item-1", isVisible: true },
      { id: "item-hidden", isVisible: false },
      { id: "item-2", isVisible: true },
      { id: "item-3", isVisible: true },
    ]);

    expect(sideMap["item-1"]).toEqual({
      visiblePosition: 1,
      side: "left",
      label: "ฝั่งซ้าย (คี่)",
    });
    expect(sideMap["item-hidden"]).toBeNull();
    expect(sideMap["item-2"]).toEqual({
      visiblePosition: 2,
      side: "right",
      label: "ฝั่งขวา (คู่)",
    });
    expect(sideMap["item-3"]).toEqual({
      visiblePosition: 3,
      side: "left",
      label: "ฝั่งซ้าย (คี่)",
    });
  });

  test("extractApiError and formatFileSize handle malformed payloads and byte boundaries cleanly", () => {
    expect(extractApiError({ error: "  รหัสผ่านผิดพลาด  " }, "fallback")).toBe(
      "รหัสผ่านผิดพลาด",
    );
    expect(extractApiError({ error: "   " }, "fallback")).toBe("fallback");
    expect(extractApiError(null, "fallback")).toBe("fallback");
    expect(extractApiError("text", "fallback")).toBe("fallback");

    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  test("reorderItemsByIds applies ID order while preserving concurrent edits and new items", () => {
    const current = [
      { id: "a", title: "Updated A" },
      { id: "b", title: "B" },
      { id: "d", title: "Concurrently Added D" },
    ];

    const reordered = reorderItemsByIds(current, ["c-deleted", "b", "a"]);
    expect(reordered).toEqual([
      { id: "b", title: "B" },
      { id: "a", title: "Updated A" },
      { id: "d", title: "Concurrently Added D" },
    ]);
    expect(reordered).not.toBe(current);
  });
});
