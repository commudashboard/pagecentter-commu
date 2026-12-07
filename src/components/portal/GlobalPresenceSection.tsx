"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Globe2,
  MapPin,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import {
  PTT_GLOBAL_OFFICES,
  PTT_OFFICE_REGIONS,
  type PttGlobalOffice,
} from "@/config/global-offices";
import {
  advanceAutoRotateLongitude,
  clampLatitude,
  clipSphereRingToFrontHemisphere,
  clusterVisiblePins,
  computePinCardPlacement,
  GLOBE_AUTO_ROTATE_DEG_PER_SEC,
  GLOBE_INITIAL_CENTER,
  normalizeLongitude,
  projectOrthographicPoint,
  shortestLongitudeDelta,
  type PinCluster,
} from "@/lib/globe-projection";
import { PortalHeadingReveal } from "./ScrollReveal";

interface WorldLandDataset {
  landRings: [number, number][][];
  thailandRings: [number, number][][];
}

interface FlyToAnimation {
  startTime: number;
  durationMs: number;
  fromLon: number;
  fromLat: number;
  deltaLon: number;
  deltaLat: number;
}

interface ActiveCardState {
  office: PttGlobalOffice;
  source: "hover" | "selected";
}

const DRAG_THRESHOLD_PX = 6;
const COAST_DURATION_MS = 180;
const HOVER_EASE_MS = 150;
const IDLE_RESUME_MS = 2000;
const FLY_TO_DURATION_MS = 600;
const CLUSTER_DISTANCE_PX = 38;

function computeGlobeGeometry(width: number, height: number) {
  const factor = width < 520 ? 0.415 : 0.378;
  const radius = Math.max(40, Math.min(width, height) * factor);
  return {
    cx: width / 2,
    cy: height / 2,
    radius,
  };
}

function drawWorldGlobe(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  centerLon: number,
  centerLat: number,
  dataset: WorldLandDataset | null,
) {
  ctx.clearRect(0, 0, width, height);
  const { cx, cy, radius } = computeGlobeGeometry(width, height);

  // Soft lavender ambient halo behind the globe
  const halo = ctx.createRadialGradient(
    cx,
    cy,
    radius * 0.82,
    cx,
    cy,
    radius * 1.18,
  );
  halo.addColorStop(0, "rgba(138, 69, 163, 0.12)");
  halo.addColorStop(0.65, "rgba(243, 230, 248, 0.28)");
  halo.addColorStop(1, "rgba(250, 249, 251, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Luminous lavender ocean matching [UI-003] editorial palette
  const ocean = ctx.createRadialGradient(
    cx - radius * 0.28,
    cy - radius * 0.26,
    radius * 0.08,
    cx,
    cy,
    radius * 1.05,
  );
  ocean.addColorStop(0, "#F2E5FA");
  ocean.addColorStop(0.55, "#DFC7EE");
  ocean.addColorStop(1, "#C9A8DF");
  ctx.fillStyle = ocean;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Subtle 30-degree graticule (parallels + meridians)
  ctx.strokeStyle = "rgba(138, 69, 163, 0.14)";
  ctx.lineWidth = Math.max(0.7, radius * 0.003);

  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.beginPath();
    let penDown = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const pt = projectOrthographicPoint(
        lon,
        lat,
        centerLon,
        centerLat,
        radius,
        cx,
        cy,
      );
      if (pt.z >= 0) {
        if (!penDown) {
          ctx.moveTo(pt.x, pt.y);
          penDown = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
  }

  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath();
    let penDown = false;
    for (let lat = -84; lat <= 84; lat += 6) {
      const pt = projectOrthographicPoint(
        lon,
        lat,
        centerLon,
        centerLat,
        radius,
        cx,
        cy,
      );
      if (pt.z >= 0) {
        if (!penDown) {
          ctx.moveTo(pt.x, pt.y);
          penDown = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
  }

  // Natural Earth 1:110m clipped country landmasses
  if (dataset) {
    ctx.fillStyle = "#FAF8FC";
    ctx.strokeStyle = "rgba(148, 114, 170, 0.56)";
    ctx.lineWidth = Math.max(0.7, radius * 0.003);
    ctx.lineJoin = "round";

    for (const ring of dataset.landRings) {
      const polys = clipSphereRingToFrontHemisphere(ring, centerLon, centerLat);
      for (const poly of polys) {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i += 1) {
          const px = cx + poly[i][0] * radius;
          const py = cy + poly[i][1] * radius;
          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Highlight Thailand in brand purple (#8A45A3) bridging visually into [UI-003]
    ctx.fillStyle = "rgba(138, 69, 163, 0.88)";
    ctx.strokeStyle = "#6F3286";
    ctx.lineWidth = Math.max(0.85, radius * 0.004);

    for (const ring of dataset.thailandRings) {
      const polys = clipSphereRingToFrontHemisphere(ring, centerLon, centerLat);
      for (const poly of polys) {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i += 1) {
          const px = cx + poly[i][0] * radius;
          const py = cy + poly[i][1] * radius;
          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Subtle rim highlight for spherical depth
  const rim = ctx.createRadialGradient(
    cx,
    cy,
    radius * 0.88,
    cx,
    cy,
    radius,
  );
  rim.addColorStop(0, "rgba(255, 255, 255, 0)");
  rim.addColorStop(1, "rgba(138, 69, 163, 0.16)");
  ctx.fillStyle = rim;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  ctx.restore();

  // Crisp sphere outline
  ctx.strokeStyle = "rgba(138, 69, 163, 0.28)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
}

export function GlobalPresenceSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const datasetRef = useRef<WorldLandDataset | null>(null);

  const lonRef = useRef<number>(GLOBE_INITIAL_CENTER.lon);
  const latRef = useRef<number>(GLOBE_INITIAL_CENTER.lat);
  const stageSizeRef = useRef<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });
  const pinNodeMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const flyToRef = useRef<FlyToAnimation | null>(null);
  const coastRef = useRef<{
    active: boolean;
    startTime: number;
    velLon: number;
    velLat: number;
  }>({ active: false, startTime: 0, velLon: 0, velLat: 0 });
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    velLon: number;
    velLat: number;
    dragging: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    velLon: 0,
    velLat: 0,
    dragging: false,
  });

  const speedFactorRef = useRef(1);
  const idleUntilRef = useRef(0);
  const hoverPauseRef = useRef(false);
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const lastTriggerElRef = useRef<HTMLElement | null>(null);
  const lastClusterKeyRef = useRef("");

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [isInViewport, setIsInViewport] = useState(false);
  const [isDocVisible, setIsDocVisible] = useState(true);
  const [mapLoadFailed, setMapLoadFailed] = useState(false);
  const [datasetVersion, setDatasetVersion] = useState(0);

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });
  const [clusters, setClusters] = useState<PinCluster<PttGlobalOffice>[]>([]);
  const [hoveredOfficeId, setHoveredOfficeId] = useState<string | null>(null);
  const [selectedOfficeId, setSelectedOfficeId] = useState<string | null>(null);
  const [openClusterId, setOpenClusterId] = useState<string | null>(null);
  const [activePinAnchor, setActivePinAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const isUserPausedRef = useRef(isUserPaused);
  const selectedOfficeIdRef = useRef(selectedOfficeId);
  const hoveredOfficeIdRef = useRef(hoveredOfficeId);
  const openClusterIdRef = useRef(openClusterId);
  const prefersReducedMotionRef = useRef(prefersReducedMotion);

  isUserPausedRef.current = isUserPaused;
  selectedOfficeIdRef.current = selectedOfficeId;
  hoveredOfficeIdRef.current = hoveredOfficeId;
  openClusterIdRef.current = openClusterId;
  prefersReducedMotionRef.current = prefersReducedMotion;

  const officeById = useMemo(() => {
    const map = new Map<string, PttGlobalOffice>();
    for (const office of PTT_GLOBAL_OFFICES) {
      map.set(office.id, office);
    }
    return map;
  }, []);

  const officesByRegion = useMemo(() => {
    return PTT_OFFICE_REGIONS.map((region) => ({
      region,
      offices: PTT_GLOBAL_OFFICES.filter(
        (office) => office.regionId === region.id,
      ),
    }));
  }, []);

  const clearHoverLeaveTimer = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  }, []);

  const syncPinsAndDraw = useCallback(() => {
    const canvas = canvasRef.current;
    const { width, height } = stageSizeRef.current;
    if (canvas && width > 0 && height > 0) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawWorldGlobe(
          ctx,
          width,
          height,
          lonRef.current,
          latRef.current,
          datasetRef.current,
        );
        ctx.restore();
      }
    }

    const { cx, cy, radius } = computeGlobeGeometry(width, height);
    const projected = PTT_GLOBAL_OFFICES.map((office) => ({
      office,
      ...projectOrthographicPoint(
        office.lon,
        office.lat,
        lonRef.current,
        latRef.current,
        radius,
        cx,
        cy,
      ),
    })).filter((item) => item.visible);

    const nextClusters = clusterVisiblePins(projected, CLUSTER_DISTANCE_PX);
    const nextClusterKey = nextClusters.map((c) => c.id).join("|");

    // Fast path: directly update GPU transform on mounted pin buttons without React re-render
    for (const cluster of nextClusters) {
      const node = pinNodeMapRef.current.get(cluster.id);
      if (node) {
        node.style.transform = `translate3d(${cluster.x.toFixed(2)}px, ${cluster.y.toFixed(2)}px, 0)`;
      }
    }

    if (nextClusterKey !== lastClusterKeyRef.current) {
      lastClusterKeyRef.current = nextClusterKey;
      setClusters(nextClusters);
    }

    const activeId = hoveredOfficeIdRef.current ?? selectedOfficeIdRef.current;
    if (activeId) {
      const match = projected.find((item) => item.office.id === activeId);
      if (match) {
        setActivePinAnchor((prev) => {
          if (
            prev &&
            Math.abs(prev.x - match.x) < 0.75 &&
            Math.abs(prev.y - match.y) < 0.75
          ) {
            return prev;
          }
          return { x: match.x, y: match.y };
        });
      } else {
        setActivePinAnchor(null);
      }
    }
  }, []);

  // Track prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    return undefined;
  }, []);

  // Track tab visibility so RAF stops in hidden tabs
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const onVisibility = () => setIsDocVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Lazy-load near viewport + pause rendering offscreen
  useEffect(() => {
    const target = sectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      setIsInViewport(true);
      return;
    }

    const preloadObs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsNearViewport(true);
          preloadObs.disconnect();
        }
      },
      { rootMargin: "320px 0px" },
    );

    const activeObs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0.02 },
    );

    preloadObs.observe(target);
    activeObs.observe(target);

    return () => {
      preloadObs.disconnect();
      activeObs.disconnect();
    };
  }, []);

  // Fetch Natural Earth 1:110m compact land + Thailand JSON near viewport
  useEffect(() => {
    if (!isNearViewport || datasetRef.current) {
      return;
    }

    let cancelled = false;
    fetch("/maps/world-land-110m.json")
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<WorldLandDataset>;
      })
      .then((data) => {
        if (
          cancelled ||
          !data ||
          !Array.isArray(data.landRings) ||
          !Array.isArray(data.thailandRings)
        ) {
          return;
        }
        datasetRef.current = data;
        setMapLoadFailed(false);
        setDatasetVersion((v) => v + 1);
      })
      .catch(() => {
        if (!cancelled) {
          setMapLoadFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isNearViewport]);

  // Measure 16:9 stage box via ResizeObserver
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const syncRect = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        stageSizeRef.current = { width: rect.width, height: rect.height };
        setStageSize({ width: rect.width, height: rect.height });
        syncPinsAndDraw();
      }
    };

    syncRect();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", syncRect);
      return () => window.removeEventListener("resize", syncRect);
    }

    const observer = new ResizeObserver(syncRect);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [syncPinsAndDraw]);

  // Re-draw when dataset loads or clusters re-render
  useEffect(() => {
    syncPinsAndDraw();
  }, [datasetVersion, clusters, hoveredOfficeId, selectedOfficeId, syncPinsAndDraw]);

  // Escape dismisses open detail card / cluster chooser and restores focus
  useEffect(() => {
    if (!selectedOfficeId && !hoveredOfficeId && !openClusterId) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      clearHoverLeaveTimer();
      hoverPauseRef.current = false;
      setHoveredOfficeId(null);
      setSelectedOfficeId(null);
      setOpenClusterId(null);
      setActivePinAnchor(null);
      idleUntilRef.current = performance.now() + IDLE_RESUME_MS;

      const trigger = lastTriggerElRef.current;
      if (trigger && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedOfficeId, hoveredOfficeId, openClusterId, clearHoverLeaveTimer]);

  // Main 60fps animation loop (stops automatically offscreen, hidden tab, or reduced motion)
  useEffect(() => {
    if (!isInViewport || !isDocVisible) {
      return;
    }

    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(48, Math.max(0, now - lastTimestamp));
      const dtSec = dtMs / 1000;
      lastTimestamp = now;

      let needsDraw = false;

      // 1. Shortest-arc fly-to camera animation on click/select
      const fly = flyToRef.current;
      if (fly) {
        const elapsed = now - fly.startTime;
        const progress = Math.min(1, elapsed / Math.max(1, fly.durationMs));
        const eased = 1 - Math.pow(1 - progress, 3);
        lonRef.current = normalizeLongitude(fly.fromLon + fly.deltaLon * eased);
        latRef.current = clampLatitude(fly.fromLat + fly.deltaLat * eased);
        needsDraw = true;
        if (progress >= 1) {
          flyToRef.current = null;
        }
      } else if (dragRef.current.dragging) {
        // Handled directly inside pointermove
      } else if (coastRef.current.active && !prefersReducedMotionRef.current) {
        // 2. Brief inertia coast after drag release (<= 180ms)
        const elapsed = now - coastRef.current.startTime;
        if (elapsed >= COAST_DURATION_MS) {
          coastRef.current.active = false;
        } else {
          const decay = 1 - elapsed / COAST_DURATION_MS;
          lonRef.current = normalizeLongitude(
            lonRef.current + coastRef.current.velLon * dtSec * decay,
          );
          latRef.current = clampLatitude(
            latRef.current + coastRef.current.velLat * dtSec * decay,
          );
          needsDraw = true;
        }
      } else if (!prefersReducedMotionRef.current) {
        // 3. Smooth left-to-right auto-rotation (3 deg/s) with 150ms hover ease-stop
        const shouldHold =
          isUserPausedRef.current ||
          hoverPauseRef.current ||
          selectedOfficeIdRef.current !== null ||
          openClusterIdRef.current !== null ||
          now < idleUntilRef.current;

        const targetSpeed = shouldHold ? 0 : 1;
        const step = dtMs / HOVER_EASE_MS;
        if (speedFactorRef.current > targetSpeed) {
          speedFactorRef.current = Math.max(
            targetSpeed,
            speedFactorRef.current - step,
          );
        } else if (speedFactorRef.current < targetSpeed) {
          speedFactorRef.current = Math.min(
            targetSpeed,
            speedFactorRef.current + step,
          );
        }

        if (speedFactorRef.current > 0.001) {
          lonRef.current = advanceAutoRotateLongitude(
            lonRef.current,
            dtSec * speedFactorRef.current,
            GLOBE_AUTO_ROTATE_DEG_PER_SEC,
          );
          needsDraw = true;
        }
      }

      if (needsDraw) {
        syncPinsAndDraw();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isInViewport, isDocVisible, syncPinsAndDraw]);

  useEffect(() => {
    return () => clearHoverLeaveTimer();
  }, [clearHoverLeaveTimer]);

  const rotateToCoordinates = useCallback(
    (targetLon: number, targetLat: number) => {
      coastRef.current.active = false;
      const clampedLat = clampLatitude(targetLat);

      if (prefersReducedMotionRef.current) {
        flyToRef.current = null;
        lonRef.current = normalizeLongitude(targetLon);
        latRef.current = clampedLat;
        syncPinsAndDraw();
        return;
      }

      flyToRef.current = {
        startTime: performance.now(),
        durationMs: FLY_TO_DURATION_MS,
        fromLon: lonRef.current,
        fromLat: latRef.current,
        deltaLon: shortestLongitudeDelta(lonRef.current, targetLon),
        deltaLat: clampedLat - latRef.current,
      };
    },
    [syncPinsAndDraw],
  );

  const handleSelectOffice = useCallback(
    (office: PttGlobalOffice, triggerEl?: HTMLElement | null) => {
      clearHoverLeaveTimer();
      if (triggerEl) {
        lastTriggerElRef.current = triggerEl;
      }
      setOpenClusterId(null);
      setHoveredOfficeId(null);
      setSelectedOfficeId(office.id);
      rotateToCoordinates(office.lon, office.lat);
    },
    [clearHoverLeaveTimer, rotateToCoordinates],
  );

  const handleResetView = useCallback(() => {
    clearHoverLeaveTimer();
    hoverPauseRef.current = false;
    setSelectedOfficeId(null);
    setHoveredOfficeId(null);
    setOpenClusterId(null);
    setActivePinAnchor(null);
    setIsUserPaused(false);
    idleUntilRef.current = performance.now() + 650;
    rotateToCoordinates(GLOBE_INITIAL_CENTER.lon, GLOBE_INITIAL_CENTER.lat);
  }, [clearHoverLeaveTimer, rotateToCoordinates]);

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const targetEl = event.target as HTMLElement | null;
    if (targetEl?.closest("button, [data-globe-card], [data-globe-cluster-menu]")) {
      return;
    }

    flyToRef.current = null;
    coastRef.current.active = false;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      velLon: 0,
      velLat: 0,
      dragging: false,
    };
  };

  const handleStagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) {
      return;
    }

    const totalDx = event.clientX - drag.startX;
    const totalDy = event.clientY - drag.startY;

    if (!drag.dragging) {
      if (Math.hypot(totalDx, totalDy) < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.dragging = true;
      setIsDraggingUI(true);
      setOpenClusterId(null);
      if (selectedOfficeIdRef.current !== null) {
        setSelectedOfficeId(null);
        setActivePinAnchor(null);
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture may not be available in synthetic tests
      }
    }

    const now = performance.now();
    const dtSec = Math.max(0.008, (now - drag.lastTime) / 1000);
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;

    const { width, height } = stageSizeRef.current;
    const { radius } = computeGlobeGeometry(width, height);
    const diameter = Math.max(120, radius * 2);
    const degPerPx = 120 / diameter;

    const dLon = -dx * degPerPx;
    const dLat = event.pointerType === "touch" ? 0 : dy * degPerPx;

    lonRef.current = normalizeLongitude(lonRef.current + dLon);
    latRef.current = clampLatitude(latRef.current + dLat);

    drag.velLon = dLon / dtSec;
    drag.velLat = dLat / dtSec;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;

    syncPinsAndDraw();
  };

  const finishStageDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) {
      return;
    }

    const wasDragging = drag.dragging;
    drag.pointerId = null;
    drag.dragging = false;
    setIsDraggingUI(false);

    if (wasDragging) {
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore capture release errors
      }

      if (
        !prefersReducedMotionRef.current &&
        Math.hypot(drag.velLon, drag.velLat) > 4
      ) {
        coastRef.current = {
          active: true,
          startTime: performance.now(),
          velLon: Math.max(-140, Math.min(140, drag.velLon * 0.45)),
          velLat: Math.max(-90, Math.min(90, drag.velLat * 0.45)),
        };
      }
      idleUntilRef.current = performance.now() + IDLE_RESUME_MS;
    }
  };

  const scheduleHoverClear = useCallback(() => {
    clearHoverLeaveTimer();
    hoverLeaveTimerRef.current = window.setTimeout(() => {
      hoverPauseRef.current = false;
      setHoveredOfficeId(null);
      if (selectedOfficeIdRef.current === null) {
        setActivePinAnchor(null);
        idleUntilRef.current = performance.now() + IDLE_RESUME_MS;
      }
    }, 140);
  }, [clearHoverLeaveTimer]);

  const activeCard: ActiveCardState | null = useMemo(() => {
    if (hoveredOfficeId) {
      const hovered = officeById.get(hoveredOfficeId);
      if (hovered) {
        return { office: hovered, source: "hover" };
      }
    }
    if (selectedOfficeId) {
      const selected = officeById.get(selectedOfficeId);
      if (selected) {
        return { office: selected, source: "selected" };
      }
    }
    return null;
  }, [hoveredOfficeId, selectedOfficeId, officeById]);

  const cardWidth = stageSize.width >= 1024 ? 256 : 216;
  const cardPlacement = useMemo(() => {
    if (!activeCard) {
      return null;
    }
    if (!activePinAnchor) {
      return { mode: "inline" as const };
    }
    return computePinCardPlacement(
      activePinAnchor.x,
      activePinAnchor.y,
      stageSize.width,
      stageSize.height,
      cardWidth,
      154,
      12,
    );
  }, [activeCard, activePinAnchor, stageSize.width, stageSize.height, cardWidth]);

  const activeCluster = useMemo(() => {
    if (!openClusterId) {
      return null;
    }
    return clusters.find((c) => c.id === openClusterId) ?? null;
  }, [openClusterId, clusters]);

  const isAutoRotating = !prefersReducedMotion && !isUserPaused;

  return (
    <section
      ref={sectionRef}
      id="global-presence"
      aria-label="เครือข่ายสำนักงาน ปตท. ทั่วโลก"
      className="relative scroll-mt-24 overflow-x-clip border-b border-[#E5E1E5]/70 bg-[#FAF9FB] px-4 py-14 sm:px-8 sm:py-20 lg:px-12 xl:px-16"
    >
      <div className="mx-auto w-full max-w-[1440px]">
        {/* Section Header + External Rotation Controls */}
        <div className="mx-auto mb-8 flex w-full max-w-[1280px] flex-col gap-5 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <PortalHeadingReveal className="max-w-2xl text-left">
            <p className="mb-3 font-display text-xs font-semibold tracking-[0.08em] text-[#8A45A3] uppercase">
              PTT GLOBAL NETWORK
            </p>
            <h2 className="font-display text-3xl font-semibold leading-[1.28] text-[#2A222B] sm:text-4xl lg:text-[2.65rem]">
              เครือข่ายสำนักงาน ปตท. ทั่วโลก
            </h2>
            <p className="mt-3 text-sm leading-[1.65] text-[#5E5560] sm:text-base">
              คลิกซ้ายค้างเพื่อหมุนลูกโลกสำรวจแต่ละทวีป หรือชี้และคลิกที่หมุดเพื่อดูที่ตั้งและบทบาทของสำนักงาน ปตท. ทั่วโลก
            </p>
          </PortalHeadingReveal>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsUserPaused((prev) => {
                  const next = !prev;
                  if (!next) {
                    setSelectedOfficeId(null);
                    setOpenClusterId(null);
                    setActivePinAnchor(null);
                    idleUntilRef.current = 0;
                  }
                  return next;
                });
              }}
              disabled={prefersReducedMotion}
              aria-pressed={isUserPaused}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D5CED7] bg-white px-4 py-2 text-xs font-medium text-[#2A222B] shadow-xs transition-colors hover:border-[#A25FBA] hover:bg-[#F7EDFC]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {isAutoRotating ? (
                <>
                  <Pause className="h-4 w-4 text-[#8A45A3]" aria-hidden="true" />
                  <span>หยุดหมุนชั่วคราว</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 text-[#8A45A3]" aria-hidden="true" />
                  <span>
                    {prefersReducedMotion ? "โหมดลดการเคลื่อนไหว" : "หมุนอัตโนมัติ"}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E5E1E5] bg-white px-4 py-2 text-xs font-medium text-[#5E5560] transition-colors hover:border-[#D5CED7] hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>กลับมุมมองเอเชีย</span>
            </button>
          </div>
        </div>

        {/* 16:9 Light Editorial Interactive Globe Frame (identical scale to Featured Video) */}
        <div className="mx-auto w-full max-w-[1280px]">
          <div
            ref={stageRef}
            data-globe-stage=""
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={finishStageDrag}
            onPointerCancel={finishStageDrag}
            style={{ touchAction: "pan-y pinch-zoom" }}
            className={`relative aspect-video w-full overflow-hidden rounded-[20px] border border-[#E5E1E5] bg-[radial-gradient(circle_at_50%_46%,rgba(247,237,252,0.88)_0%,rgba(255,255,255,1)_68%)] shadow-[0_24px_56px_-28px_rgba(42,34,43,0.16)] select-none sm:rounded-[24px] ${
              isDraggingUI ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {/* High-DPI 2D Orthographic Canvas */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Accessible interactive pin layer (GPU translate3d only, hidden on back hemisphere) */}
            <div className="pointer-events-none absolute inset-0 z-10">
              {clusters.map((cluster) => {
                const isCluster = cluster.items.length > 1;
                const singleOffice = !isCluster ? cluster.items[0].office : null;
                const isSelected = Boolean(
                  (singleOffice && selectedOfficeId === singleOffice.id) ||
                    (isCluster && openClusterId === cluster.id),
                );
                const isHovered = Boolean(
                  singleOffice && hoveredOfficeId === singleOffice.id,
                );
                const isHQ = Boolean(singleOffice?.isHeadquarters);

                return (
                  <button
                    key={cluster.id}
                    ref={(node) => {
                      if (node) {
                        pinNodeMapRef.current.set(cluster.id, node);
                      } else {
                        pinNodeMapRef.current.delete(cluster.id);
                      }
                    }}
                    type="button"
                    data-globe-pin={singleOffice ? singleOffice.id : cluster.id}
                    aria-label={
                      isCluster
                        ? `กลุ่มสำนักงาน ปตท. ${cluster.items.length} แห่ง — กดเพื่อเลือก`
                        : `${singleOffice!.name} (${singleOffice!.locationLineTh})`
                    }
                    aria-pressed={isSelected}
                    style={{
                      transform: `translate3d(${cluster.x.toFixed(2)}px, ${cluster.y.toFixed(2)}px, 0)`,
                    }}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "touch" || !singleOffice) {
                        return;
                      }
                      clearHoverLeaveTimer();
                      hoverPauseRef.current = true;
                      lastTriggerElRef.current = event.currentTarget;
                      setHoveredOfficeId(singleOffice.id);
                      setActivePinAnchor({ x: cluster.x, y: cluster.y });
                    }}
                    onPointerLeave={(event) => {
                      if (event.pointerType === "touch" || !singleOffice) {
                        return;
                      }
                      scheduleHoverClear();
                    }}
                    onFocus={(event) => {
                      if (!singleOffice) {
                        return;
                      }
                      clearHoverLeaveTimer();
                      hoverPauseRef.current = true;
                      lastTriggerElRef.current = event.currentTarget;
                      setHoveredOfficeId(singleOffice.id);
                      setActivePinAnchor({ x: cluster.x, y: cluster.y });
                    }}
                    onBlur={() => {
                      if (!singleOffice) {
                        return;
                      }
                      scheduleHoverClear();
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (isCluster) {
                        lastTriggerElRef.current = event.currentTarget;
                        setSelectedOfficeId(null);
                        setHoveredOfficeId(null);
                        setOpenClusterId((prev) =>
                          prev === cluster.id ? null : cluster.id,
                        );
                        return;
                      }
                      handleSelectOffice(singleOffice!, event.currentTarget);
                    }}
                    className="pointer-events-auto absolute top-0 left-0 -mt-[22px] -ml-[22px] flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                  >
                    {isCluster ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#8A45A3] font-display text-xs font-semibold text-white shadow-[0_6px_16px_rgba(138,69,163,0.45)] tabular-nums">
                        {cluster.items.length}
                      </span>
                    ) : (
                      <span className="relative flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className={`globe-pin-pulse pointer-events-none absolute h-7 w-7 rounded-full ${
                            isHQ ? "bg-[#2A222B]/25" : "bg-[#8A45A3]/30"
                          }`}
                        />
                        <span
                          className={`relative flex items-center justify-center rounded-full border-2 border-white shadow-[0_4px_12px_rgba(42,34,43,0.34)] transition-transform duration-150 motion-reduce:transition-none ${
                            isSelected || isHovered ? "scale-125" : "scale-100"
                          } ${
                            isHQ
                              ? "h-4 w-4 bg-[#2A222B] ring-2 ring-[#8A45A3]/45"
                              : "h-3.5 w-3.5 bg-[#8A45A3]"
                          }`}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Floating Side Slide-Out Detail Card (Desktop & Tablet beside the pin) */}
            {activeCard && cardPlacement?.mode === "floating" && (
              <div
                key={`${activeCard.office.id}-${cardPlacement.side}`}
                data-globe-card=""
                data-slide-side={cardPlacement.side}
                role="region"
                aria-label={`รายละเอียด ${activeCard.office.name}`}
                onPointerEnter={() => {
                  clearHoverLeaveTimer();
                  hoverPauseRef.current = true;
                }}
                onPointerLeave={() => {
                  if (activeCard.source === "hover") {
                    scheduleHoverClear();
                  }
                }}
                style={{
                  width: `${cardWidth}px`,
                  transform: `translate3d(${Math.round(cardPlacement.left)}px, ${Math.round(cardPlacement.top)}px, 0)`,
                }}
                className="pointer-events-auto absolute top-0 left-0 z-20"
              >
                <div
                  data-globe-card-panel={cardPlacement.side}
                  className="rounded-2xl border border-[#D5CED7] bg-white/96 p-4 text-left shadow-[0_18px_40px_-16px_rgba(42,34,43,0.28)] backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A3B91]">
                        {activeCard.office.regionLabelTh}
                      </span>
                      {activeCard.office.isHeadquarters && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2A222B] px-2 py-0.5 text-[11px] font-semibold text-white">
                          <Building2 className="h-3 w-3" aria-hidden="true" />
                          <span>HQ</span>
                        </span>
                      )}
                    </div>

                    {activeCard.source === "selected" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOfficeId(null);
                          setActivePinAnchor(null);
                          idleUntilRef.current = performance.now() + IDLE_RESUME_MS;
                        }}
                        aria-label="ปิดรายละเอียดสำนักงาน"
                        className="-mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#5E5560] transition-colors hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-sm font-semibold leading-[1.35] text-[#2A222B] sm:text-[0.9375rem]">
                    {activeCard.office.name}
                  </h3>

                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#7A3B91]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{activeCard.office.locationLineTh}</span>
                  </p>

                  <p className="mt-2 text-xs leading-[1.6] text-[#5E5560]">
                    {activeCard.office.detailsTh}
                  </p>
                </div>
              </div>
            )}

            {/* Subtle status / drag cue pills inside 16:9 corners (hidden on tiny mobile) */}
            <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 hidden items-center gap-2 rounded-full border border-[#E5E1E5]/90 bg-white/90 px-3 py-1.5 text-xs font-medium text-[#5E5560] shadow-xs backdrop-blur-sm sm:inline-flex">
              <Globe2 className="h-3.5 w-3.5 text-[#8A45A3]" aria-hidden="true" />
              <span className="tabular-nums">
                {PTT_GLOBAL_OFFICES.length} จุดยุทธศาสตร์ · 4 ภูมิภาค
              </span>
            </div>

            <div className="pointer-events-none absolute right-3.5 bottom-3.5 z-10 hidden items-center gap-1.5 rounded-full border border-[#E5E1E5]/90 bg-white/90 px-3 py-1.5 text-xs font-medium text-[#5E5560] shadow-xs backdrop-blur-sm md:inline-flex">
              <MoveHorizontal
                className="h-3.5 w-3.5 text-[#8A45A3]"
                aria-hidden="true"
              />
              <span>คลิกซ้ายค้างแล้วลากเพื่อหมุนโลก</span>
            </div>

            {mapLoadFailed && (
              <div
                role="status"
                className="absolute right-3.5 bottom-3.5 left-3.5 z-20 rounded-xl border border-[#E5E1E5] bg-white/95 px-4 py-2.5 text-center text-xs text-[#5E5560] shadow-sm sm:left-auto sm:text-left"
              >
                ไม่สามารถโหลดแผนที่พื้นหลังได้ชั่วคราว — สามารถเลือกดูรายชื่อสำนักงานทั้งหมดด้านล่างได้ตามปกติ
              </div>
            )}
          </div>

          {/* Cluster Chooser (when overlapping pins are tapped on compact viewports) */}
          {activeCluster && (
            <div
              data-globe-cluster-menu=""
              role="region"
              aria-label="เลือกสำนักงานในพื้นที่ใกล้เคียง"
              className="mt-3 rounded-2xl border border-[#D5CED7] bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#2A222B]">
                  พบสำนักงานใกล้เคียง {activeCluster.items.length} แห่ง — เลือกเพื่อดูรายละเอียด
                </p>
                <button
                  type="button"
                  onClick={() => setOpenClusterId(null)}
                  aria-label="ปิดตัวเลือกกลุ่มสำนักงาน"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5E5560] hover:bg-[#EFEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {activeCluster.items.map(({ office }) => (
                  <button
                    key={office.id}
                    type="button"
                    onClick={(event) =>
                      handleSelectOffice(office, event.currentTarget)
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E5E1E5] bg-[#FAF9FB] px-3.5 py-2 text-xs font-medium text-[#2A222B] hover:border-[#8A45A3] hover:bg-[#F7EDFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                  >
                    <MapPin
                      className="h-3.5 w-3.5 text-[#8A45A3]"
                      aria-hidden="true"
                    />
                    <span>{office.cityTh}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Inline Full-Width Detail Card (Mobile 375px & narrow fallback when floating card cannot clear edges) */}
          {activeCard && cardPlacement?.mode === "inline" && (
            <div
              data-globe-card="inline"
              role="region"
              aria-label={`รายละเอียด ${activeCard.office.name}`}
              className="mt-3 rounded-2xl border border-[#D5CED7] bg-white p-4 text-left shadow-sm sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-[#F3E6F8] px-2.5 py-0.5 text-xs font-semibold text-[#7A3B91]">
                    {activeCard.office.regionLabelTh}
                  </span>
                  {activeCard.office.isHeadquarters && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2A222B] px-2.5 py-0.5 text-xs font-semibold text-white">
                      <Building2 className="h-3 w-3" aria-hidden="true" />
                      <span>สำนักงานใหญ่ · HQ</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedOfficeId(null);
                    setHoveredOfficeId(null);
                    setActivePinAnchor(null);
                    idleUntilRef.current = performance.now() + IDLE_RESUME_MS;
                  }}
                  aria-label="ปิดรายละเอียดสำนักงาน"
                  className="flex min-h-[44px] min-w-[44px] -mt-2 -mr-2 items-center justify-center rounded-full text-[#5E5560] hover:bg-[#EFEBF0] hover:text-[#2A222B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <h3 className="mt-2 font-display text-base font-semibold leading-[1.35] text-[#2A222B]">
                {activeCard.office.name}
              </h3>

              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#7A3B91]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{activeCard.office.locationLineTh}</span>
              </p>

              <p className="mt-2 text-sm leading-[1.6] text-[#5E5560]">
                {activeCard.office.detailsTh}
              </p>
            </div>
          )}

          {/* Region-Grouped Global Directory (always reachable even for back-hemisphere offices or no-JS) */}
          <div
            aria-label="รายชื่อสำนักงาน ปตท. แยกตามภูมิภาค"
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {officesByRegion.map(({ region, offices }) => (
              <div
                key={region.id}
                className="rounded-2xl border border-[#E5E1E5] bg-white p-4 shadow-[0_10px_28px_-22px_rgba(42,34,43,0.16)]"
              >
                <p className="font-display text-xs font-semibold tracking-[0.06em] text-[#8A45A3] uppercase">
                  {region.labelTh}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-1">
                  {offices.map((office) => {
                    const isActive = selectedOfficeId === office.id;
                    return (
                      <button
                        key={office.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={(event) =>
                          handleSelectOffice(office, event.currentTarget)
                        }
                        className={`flex min-h-[44px] w-full cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8A45A3] ${
                          isActive
                            ? "border-[#8A45A3] bg-[#F7EDFC] text-[#2A222B]"
                            : "border-[#EFEBF0] bg-[#FAF9FB] text-[#2A222B] hover:border-[#D5CED7] hover:bg-[#EFEBF0]"
                        }`}
                      >
                        <span className="flex w-full items-center justify-between gap-1.5 text-xs font-semibold leading-[1.4]">
                          <span className="truncate">{office.cityTh}</span>
                          {office.isHeadquarters && (
                            <span className="shrink-0 rounded-full bg-[#2A222B] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              HQ
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 line-clamp-1 text-[11px] leading-[1.5] text-[#5E5560]">
                          {office.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
