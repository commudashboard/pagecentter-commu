"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export const THAILAND_MAP_ALT =
  "ลูกโลกด้านเอเชียซูมเข้าหาประเทศไทยที่แสดงด้วยสีม่วง";

export const THAILAND_ZOOM_MAX = 7.4;
export const THAILAND_REST_SCALE = THAILAND_ZOOM_MAX / 6;

const MAP_ASSETS = {
  globe: "/maps/globe.webp",
  asia: "/maps/southeast-asia.webp",
  thailand: "/maps/thailand.webp",
} as const;

export function computeThailandZoomFactor(progress: number): number {
  const t = Math.min(1, Math.max(0, (progress - 0.08) / 0.8));
  const smooth = t * t * (3 - 2 * t);
  return THAILAND_ZOOM_MAX ** smooth;
}

export function computeThailandSceneTransforms(progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const zoom = computeThailandZoomFactor(p);
  const globeScale = Math.min(2.8, Math.max(1, zoom));
  const asiaScale = Math.min(3, zoom / 2.4);
  const thaiScale = zoom / 6;
  const asiaAlpha = Math.min(1, Math.max(0, (zoom - 2.4) / (2.8 - 2.4)));
  const thaiAlpha = Math.min(1, Math.max(0, (zoom - 6) / (7.1 - 6)));
  const labelAlpha = Math.min(1, Math.max(0, (p - 0.75) / (0.88 - 0.75)));

  return {
    zoom,
    globeScale,
    asiaScale,
    thaiScale,
    asiaAlpha,
    thaiAlpha,
    labelAlpha,
  };
}

export function ThailandZoomScene() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [layersDecoded, setLayersDecoded] = useState(false);
  const [restImageError, setRestImageError] = useState(false);

  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ["center 82%", "center 40%"],
  });

  const zoom = useTransform(scrollYProgress, (p) =>
    computeThailandZoomFactor(p),
  );
  const globeScale = useTransform(zoom, [1, 2.8], [1, 2.8]);
  const asiaScale = useTransform(zoom, (z) => Math.min(3, z / 2.4));
  const thaiScale = useTransform(zoom, (z) => z / 6);
  const asiaAlpha = useTransform(zoom, [2.4, 2.8], [0, 1]);
  const thaiAlpha = useTransform(zoom, [6, 7.1], [0, 1]);
  const labelAlpha = useTransform(scrollYProgress, [0.75, 0.88], [0, 1]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mq.matches);
    syncPreference();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", syncPreference);
      return () => mq.removeEventListener("change", syncPreference);
    }

    return undefined;
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || typeof window === "undefined") {
      return;
    }

    let cancelled = false;
    const sources = [MAP_ASSETS.globe, MAP_ASSETS.asia, MAP_ASSETS.thailand];

    void Promise.all(
      sources.map(
        (src) =>
          new Promise<void>((resolve, reject) => {
            const img = new window.Image();
            img.decoding = "async";
            img.src = src;

            if (typeof img.decode === "function") {
              img
                .decode()
                .then(() => resolve())
                .catch(() => {
                  if (img.complete && img.naturalWidth > 0) {
                    resolve();
                  } else {
                    reject(new Error(`Failed to decode ${src}`));
                  }
                });
              return;
            }

            img.onload = () => resolve();
            img.onerror = () => reject(new Error(`Failed to load ${src}`));
          }),
      ),
    )
      .then(() => {
        if (!cancelled) {
          setLayersDecoded(true);
        }
      })
      .catch(() => {
        // Keep the resting Thailand frame cleanly if any supplementary asset fails
      });

    return () => {
      cancelled = true;
    };
  }, [prefersReducedMotion]);

  const showInteractiveStage = layersDecoded && !prefersReducedMotion;

  return (
    <div
      ref={frameRef}
      className="thailand-zoom-frame relative w-full overflow-hidden rounded-[22px] border border-[#E5E1E5] bg-gradient-to-b from-[#FAF9FB] to-[#F7EDFC] shadow-[0_20px_48px_-28px_rgba(42,34,43,0.18)]"
    >
      {/* Pre-JS / Reduced-Motion / Fallback resting Thailand layer */}
      <div
        data-thailand-zoom-rest=""
        className="absolute inset-0 h-full w-full overflow-hidden"
      >
        {restImageError ? (
          <div
            role="img"
            aria-label={THAILAND_MAP_ALT}
            className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#FAF9FB] to-[#F7EDFC]"
          />
        ) : (
          /* Standard <img> serves local WebP cleanly at 1200x800 orthographic projection */
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={MAP_ASSETS.thailand}
            alt={THAILAND_MAP_ALT}
            width={1200}
            height={800}
            loading="lazy"
            decoding="async"
            onError={() => setRestImageError(true)}
            style={{ transform: `scale(${THAILAND_REST_SCALE})` }}
            className="h-full w-full origin-center object-cover"
          />
        )}

        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-[#E5E1E5] bg-[#FAF9FB]/95 px-3 py-1 text-xs font-semibold leading-[1.55] text-[#2A222B] shadow-xs backdrop-blur-xs sm:bottom-4 sm:left-4 sm:text-sm"
        >
          ประเทศไทย
        </span>
      </div>

      {/* Scroll-linked 3-layer GPU-composited orthographic zoom stage (mounted only once decoded) */}
      {showInteractiveStage && (
        <div
          data-thailand-zoom-stage=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden bg-gradient-to-b from-[#FAF9FB] to-[#F7EDFC]"
        >
          <motion.img
            src={MAP_ASSETS.globe}
            alt=""
            aria-hidden="true"
            width={1200}
            height={800}
            style={{ scale: globeScale }}
            className="absolute inset-0 h-full w-full origin-center object-cover will-change-transform"
          />

          <motion.img
            src={MAP_ASSETS.asia}
            alt=""
            aria-hidden="true"
            width={1200}
            height={800}
            style={{ scale: asiaScale, opacity: asiaAlpha }}
            className="absolute inset-0 h-full w-full origin-center object-cover will-change-transform"
          />

          <motion.img
            src={MAP_ASSETS.thailand}
            alt=""
            aria-hidden="true"
            width={1200}
            height={800}
            style={{ scale: thaiScale, opacity: thaiAlpha }}
            className="absolute inset-0 h-full w-full origin-center object-cover will-change-transform"
          />

          <motion.span
            aria-hidden="true"
            style={{ opacity: labelAlpha }}
            className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-[#E5E1E5] bg-[#FAF9FB]/95 px-3 py-1 text-xs font-semibold leading-[1.55] text-[#2A222B] shadow-xs backdrop-blur-xs sm:bottom-4 sm:left-4 sm:text-sm"
          >
            ประเทศไทย
          </motion.span>
        </div>
      )}
    </div>
  );
}
