"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  buildCloudinaryPlaybackUrl,
  buildCloudinaryPosterUrl,
  hasConfiguredFeaturedVideoUrl,
} from "@/lib/media/cloudinary-video";
import type { PortalSiteSetting } from "@/lib/portal-data";
import { ScrollReveal } from "./ScrollReveal";

interface FeaturedVideoSectionProps {
  settings: PortalSiteSetting;
}

export type ResolvedFeaturedVideoMedia =
  | { active: false }
  | { active: true; playbackUrl: string; posterUrl?: string };

export interface VideoAutoplayState {
  inView: boolean;
  prefersReducedMotion: boolean;
  userPaused: boolean;
  hasEnded: boolean;
  hasError: boolean;
}

/**
 * Resolves whether the Featured Video section should render and computes its
 * optimized playback and start-frame poster URLs.
 */
export function resolveFeaturedVideoMedia(
  settings: Pick<
    PortalSiteSetting,
    "featuredVideoEnabled" | "featuredVideoUrl"
  >,
): ResolvedFeaturedVideoMedia {
  if (
    !settings.featuredVideoEnabled ||
    !hasConfiguredFeaturedVideoUrl(settings.featuredVideoUrl)
  ) {
    return { active: false };
  }

  return {
    active: true,
    playbackUrl: buildCloudinaryPlaybackUrl(settings.featuredVideoUrl),
    posterUrl: buildCloudinaryPosterUrl(settings.featuredVideoUrl),
  };
}

/**
 * Determines whether the inline video should play automatically based on
 * viewport visibility, reduced-motion preference, manual pause, ended, and error state.
 */
export function shouldAutoplayVideo(state: VideoAutoplayState): boolean {
  return (
    state.inView &&
    !state.prefersReducedMotion &&
    !state.userPaused &&
    !state.hasEnded &&
    !state.hasError
  );
}

/**
 * Keeps SSR and above-the-fold initial paint at `preload="none"`, then switches
 * to `metadata` (under reduced motion) or `auto` once the viewport preload observer
 * or user interaction begins loading the video source.
 */
export function resolveVideoPreloadMode(state: {
  shouldLoadSource: boolean;
  prefersReducedMotion: boolean;
}): "none" | "metadata" | "auto" {
  if (!state.shouldLoadSource) {
    return "none";
  }
  return state.prefersReducedMotion ? "metadata" : "auto";
}

/**
 * Returns true when an explicit user Play, Unmute, or Retry action is waiting
 * for the `<video>` element to mount with its source attached.
 */
export function shouldTriggerDeferredPlay(state: {
  pendingManualPlay: boolean;
  shouldLoadSource: boolean;
  hasError: boolean;
}): boolean {
  return state.pendingManualPlay && state.shouldLoadSource && !state.hasError;
}

export function FeaturedVideoSection({ settings }: FeaturedVideoSectionProps) {
  const media = resolveFeaturedVideoMedia(settings);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [shouldLoadSource, setShouldLoadSource] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [pendingManualPlay, setPendingManualPlay] = useState(false);

  const activePlaybackUrl = media.active ? media.playbackUrl : "";

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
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
    if (!media.active) {
      return;
    }

    const target = frameRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setShouldLoadSource(true);
      setIsInView(true);
      return;
    }

    const preloadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadSource(true);
          preloadObserver.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.45);
      },
      { threshold: [0, 0.45] },
    );

    preloadObserver.observe(target);
    visibilityObserver.observe(target);

    return () => {
      preloadObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, [media.active, activePlaybackUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = isMuted;
  }, [isMuted, shouldLoadSource, reloadNonce]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoadSource || hasError) {
      return;
    }

    if (
      shouldAutoplayVideo({
        inView: isInView,
        prefersReducedMotion,
        userPaused,
        hasEnded,
        hasError,
      })
    ) {
      setIsBuffering(video.readyState < 3);
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        void playPromise.catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
        });
      }
      return;
    }

    if (!isInView && !video.paused) {
      video.pause();
    }
  }, [
    shouldLoadSource,
    isInView,
    prefersReducedMotion,
    userPaused,
    hasEnded,
    hasError,
    reloadNonce,
  ]);

  useEffect(() => {
    if (
      !shouldTriggerDeferredPlay({
        pendingManualPlay,
        shouldLoadSource,
        hasError,
      })
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video) {
      return;
    }

    setPendingManualPlay(false);
    setIsBuffering(video.readyState < 3);
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      void playPromise.catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
    }
  }, [pendingManualPlay, shouldLoadSource, hasError, reloadNonce]);

  if (!media.active) {
    return null;
  }

  const eyebrow = settings.featuredVideoEyebrow.trim();
  const title = settings.featuredVideoTitle.trim();
  const caption = settings.featuredVideoCaption.trim();
  const hasHeaderCopy =
    eyebrow.length > 0 || title.length > 0 || caption.length > 0;

  function triggerPlayNow() {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (hasEnded) {
      video.currentTime = 0;
      setHasEnded(false);
    }

    setIsBuffering(video.readyState < 3);
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      void playPromise.catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
      });
    }
  }

  function handleTogglePlay() {
    if (hasError) {
      return;
    }

    if (!shouldLoadSource) {
      setUserPaused(false);
      setHasEnded(false);
      setShouldLoadSource(true);
      setPendingManualPlay(true);
      setIsBuffering(true);
      return;
    }

    const video = videoRef.current;
    if (!video) {
      return;
    }

    if (isPlaying && !video.paused) {
      setUserPaused(true);
      video.pause();
      return;
    }

    setUserPaused(false);
    triggerPlayNow();
  }

  function handleToggleMute() {
    if (hasError) {
      return;
    }

    const nextMuted = !isMuted;
    setIsMuted(nextMuted);

    const video = videoRef.current;
    if (video) {
      video.muted = nextMuted;
    }

    if (!nextMuted && !shouldLoadSource) {
      setUserPaused(false);
      setShouldLoadSource(true);
      setPendingManualPlay(true);
      setIsBuffering(true);
      return;
    }

    if (!nextMuted && video && video.paused) {
      setUserPaused(false);
      triggerPlayNow();
    }
  }

  function handleRetryLoad() {
    setHasError(false);
    setHasEnded(false);
    setUserPaused(false);
    setIsVideoReady(false);
    setIsBuffering(true);
    setShouldLoadSource(true);
    setPendingManualPlay(true);
    setReloadNonce((prev) => prev + 1);
  }

  const playButtonLabel = hasEnded
    ? "เล่นวิดีโออีกครั้ง"
    : isPlaying
      ? "หยุดวิดีโอชั่วคราว"
      : "เล่นวิดีโอ";

  return (
    <section
      id="video"
      aria-label={title || "วิดีโอหลักหน้าเว็บ"}
      className="relative scroll-mt-24 overflow-x-clip bg-[#FAF9FB] px-4 py-12 sm:px-6 sm:py-16 lg:px-10"
    >
      <div className="mx-auto max-w-[1360px]">
        <div className="overflow-hidden rounded-[28px] border border-[#E5E1E5]/70 bg-white px-4 py-10 sm:rounded-[36px] sm:px-8 sm:py-14 lg:px-12 lg:py-16">
          {hasHeaderCopy && (
            <ScrollReveal className="mx-auto mb-8 max-w-3xl text-center sm:mb-12">
              {eyebrow.length > 0 && (
                <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
                  {eyebrow}
                </p>
              )}
              {title.length > 0 && (
                <h2 className="font-serif text-3xl font-normal leading-[1.32] text-[#2A222B] sm:text-4xl lg:text-[2.75rem]">
                  {title}
                </h2>
              )}
              {caption.length > 0 && (
                <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-[1.65] text-[#5E5560] sm:text-base">
                  {caption}
                </p>
              )}
            </ScrollReveal>
          )}

          {/* Apple-inspired 16:9 dark cinema frame */}
          <ScrollReveal delay={0.06}>
            <div
              ref={frameRef}
              className="relative mx-auto aspect-video w-full max-w-[1160px] overflow-hidden rounded-[20px] border border-[#2A222B]/14 bg-[#1A151B] shadow-[0_28px_60px_-28px_rgba(42,34,43,0.34)] sm:rounded-[24px]"
            >
              {/* Start-frame poster layer prevents any black flash before video decodes */}
              {media.posterUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={media.posterUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              )}

              <video
                key={`${media.playbackUrl}-${reloadNonce}`}
                ref={videoRef}
                src={shouldLoadSource ? media.playbackUrl : undefined}
                poster={media.posterUrl}
                muted={isMuted}
                playsInline
                loop={settings.featuredVideoLoop}
                preload={resolveVideoPreloadMode({
                  shouldLoadSource,
                  prefersReducedMotion,
                })}
                aria-label={title || "วิดีโอนำเสนอผลงานทีม"}
                onLoadedMetadata={() => {
                  setIsBuffering(false);
                }}
                onLoadedData={() => {
                  setIsVideoReady(true);
                  setIsBuffering(false);
                }}
                onCanPlay={() => {
                  setIsVideoReady(true);
                  setIsBuffering(false);
                }}
                onWaiting={() => setIsBuffering(true)}
                onPlaying={() => {
                  setIsVideoReady(true);
                  setIsPlaying(true);
                  setIsBuffering(false);
                  setHasEnded(false);
                }}
                onPause={() => {
                  setIsPlaying(false);
                  setIsBuffering(false);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setIsBuffering(false);
                  if (!settings.featuredVideoLoop) {
                    setHasEnded(true);
                  }
                }}
                onError={() => {
                  if (shouldLoadSource) {
                    setHasError(true);
                    setIsPlaying(false);
                    setIsBuffering(false);
                  }
                }}
                className={`relative z-10 h-full w-full object-cover transition-opacity duration-500 ease-out motion-reduce:transition-none ${
                  isVideoReady ? "opacity-100" : "opacity-0"
                }`}
              />

              {/* Subtle bottom gradient for legible floating controls */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-[#1A151B]/65 via-[#1A151B]/20 to-transparent"
              />

              {/* Top-left subtle muted hint pill when playing silently */}
              {!hasError && isMuted && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="absolute top-3.5 left-3.5 z-30 inline-flex min-h-[36px] items-center gap-2 rounded-full border border-white/18 bg-[#2A222B]/70 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#2A222B]/88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB] sm:top-5 sm:left-5"
                >
                  <VolumeX
                    className="h-3.5 w-3.5 text-[#DFC4EB]"
                    aria-hidden="true"
                  />
                  <span>ปิดเสียงอยู่ · แตะเปิดเสียง</span>
                </button>
              )}

              {/* Bottom-right Apple-style circular frosted glass controls */}
              {!hasError && (
                <div className="absolute right-3.5 bottom-3.5 z-30 flex items-center gap-2.5 sm:right-5 sm:bottom-5">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? "เปิดเสียงวิดีโอ" : "ปิดเสียงวิดีโอ"}
                    aria-pressed={!isMuted}
                    title={isMuted ? "เปิดเสียง" : "ปิดเสียง"}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/20 bg-[#2A222B]/72 text-white shadow-lg backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-[#2A222B]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
                  >
                    {isMuted ? (
                      <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={playButtonLabel}
                    aria-busy={isBuffering}
                    title={playButtonLabel}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/20 bg-[#2A222B]/72 text-white shadow-lg backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-[#2A222B]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
                  >
                    {isBuffering ? (
                      <Loader2
                        className="h-[18px] w-[18px] animate-spin"
                        aria-hidden="true"
                      />
                    ) : hasEnded ? (
                      <RotateCcw
                        className="h-[18px] w-[18px]"
                        aria-hidden="true"
                      />
                    ) : isPlaying ? (
                      <Pause className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Play
                        className="h-[18px] w-[18px] translate-x-[1px]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
              )}

              {/* Error recovery overlay */}
              {hasError && (
                <div
                  role="alert"
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#1A151B]/88 p-6 text-center text-white backdrop-blur-sm"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#DFC4EB]">
                    <AlertCircle className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium sm:text-base">
                    ไม่สามารถโหลดวิดีโอจากลิงก์นี้ได้ในขณะนี้
                  </p>
                  <button
                    type="button"
                    onClick={handleRetryLoad}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-white/12 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DFC4EB]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>ลองโหลดใหม่</span>
                  </button>
                </div>
              )}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
