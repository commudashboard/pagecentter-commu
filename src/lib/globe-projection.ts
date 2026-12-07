export const GLOBE_AUTO_ROTATE_DEG_PER_SEC = 3;
export const GLOBE_LATITUDE_LIMIT = 65;
export const GLOBE_INITIAL_CENTER = {
  lon: 96,
  lat: 16,
} as const;

const DEG_TO_RAD = Math.PI / 180;
const VISIBILITY_Z_THRESHOLD = 0.05;
const HORIZON_ARC_STEP_RAD = 0.085;

export interface OrthographicProjectionResult {
  x: number;
  y: number;
  z: number;
  visible: boolean;
}

export interface CameraSpacePoint {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPinItem<T> {
  office: T;
  x: number;
  y: number;
  z: number;
  visible: boolean;
}

export interface PinCluster<T> {
  id: string;
  x: number;
  y: number;
  items: ProjectedPinItem<T>[];
}

export type PinCardPlacement =
  | {
      mode: "floating";
      side: "right" | "left";
      left: number;
      top: number;
    }
  | {
      mode: "inline";
    };

export function clampLatitude(lat: number): number {
  return Math.max(-GLOBE_LATITUDE_LIMIT, Math.min(GLOBE_LATITUDE_LIMIT, lat));
}

export function normalizeLongitude(lon: number): number {
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped <= -180) {
    wrapped += 360;
  }
  return wrapped;
}

/**
 * Returns the shortest signed longitude delta in [-180, 180] from `fromLon` to `toLon`.
 */
export function shortestLongitudeDelta(fromLon: number, toLon: number): number {
  const diff = ((toLon - fromLon + 540) % 360) - 180;
  return diff === -180 ? 180 : diff;
}

/**
 * Advances camera longitude so front-hemisphere landmasses visually glide left -> right.
 */
export function advanceAutoRotateLongitude(
  currentLon: number,
  deltaSeconds: number,
  degPerSec = GLOBE_AUTO_ROTATE_DEG_PER_SEC,
): number {
  return normalizeLongitude(currentLon - degPerSec * deltaSeconds);
}

/**
 * Converts geographic (lon, lat) in degrees to rotated unit-sphere camera space.
 * `+x` points right, `+y` points down (Canvas 2D screen orientation), `+z` faces viewer.
 */
export function toCameraSpace(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
): CameraSpacePoint {
  const latRad = lat * DEG_TO_RAD;
  const cLatRad = centerLat * DEG_TO_RAD;
  const dLonRad = (lon - centerLon) * DEG_TO_RAD;

  const cosLat = Math.cos(latRad);
  const sinLat = Math.sin(latRad);
  const cosCLat = Math.cos(cLatRad);
  const sinCLat = Math.sin(cLatRad);
  const cosDLon = Math.cos(dLonRad);

  const x = cosLat * Math.sin(dLonRad);
  const y = -(cosCLat * sinLat - sinCLat * cosLat * cosDLon);
  const z = sinCLat * sinLat + cosCLat * cosLat * cosDLon;

  return { x, y, z };
}

export function projectOrthographicPoint(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
  radius: number,
  cx: number,
  cy: number,
): OrthographicProjectionResult {
  const p = toCameraSpace(lon, lat, centerLon, centerLat);
  return {
    x: cx + p.x * radius,
    y: cy + p.y * radius,
    z: p.z,
    visible: p.z > VISIBILITY_Z_THRESHOLD,
  };
}

function normalizeHorizon2D(x: number, y: number): [number, number] {
  const len = Math.hypot(x, y);
  if (len < 1e-6) {
    return [1, 0];
  }
  return [x / len, y / len];
}

function interpolateHorizonCrossing(
  a: CameraSpacePoint,
  b: CameraSpacePoint,
): [number, number] {
  const denom = a.z - b.z;
  const t = Math.abs(denom) < 1e-9 ? 0.5 : a.z / denom;
  return normalizeHorizon2D(a.x + t * (b.x - a.x), a.y + t * (b.y - a.y));
}

function appendHorizonArc(
  out: [number, number][],
  exitPt: [number, number],
  entryPt: [number, number],
) {
  const startAngle = Math.atan2(exitPt[1], exitPt[0]);
  const endAngle = Math.atan2(entryPt[1], entryPt[0]);

  let ccwDelta = endAngle - startAngle;
  if (ccwDelta < 0) {
    ccwDelta += Math.PI * 2;
  }
  const cwDelta = ccwDelta - Math.PI * 2;
  const chosenDelta = Math.abs(ccwDelta) <= Math.abs(cwDelta) ? ccwDelta : cwDelta;

  const steps = Math.max(1, Math.ceil(Math.abs(chosenDelta) / HORIZON_ARC_STEP_RAD));
  for (let i = 1; i < steps; i += 1) {
    const angle = startAngle + (chosenDelta * i) / steps;
    out.push([Math.cos(angle), Math.sin(angle)]);
  }
}

/**
 * Clips a closed [lon, lat] polygon ring against the z = 0 front-hemisphere plane
 * in unit-sphere coordinates (x, y in [-1, 1]), tracing smooth circular arcs along
 * the horizon limb whenever a continent wraps behind the globe.
 */
export function clipSphereRingToFrontHemisphere(
  ring: readonly [number, number][],
  centerLon: number,
  centerLat: number,
): [number, number][][] {
  if (ring.length < 3) {
    return [];
  }

  const camPts: CameraSpacePoint[] = [];
  const lastIdx =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  let firstVisibleIndex = -1;
  let allVisible = true;

  for (let i = 0; i < lastIdx; i += 1) {
    const pt = toCameraSpace(ring[i][0], ring[i][1], centerLon, centerLat);
    camPts.push(pt);
    if (pt.z >= 0) {
      if (firstVisibleIndex === -1) {
        firstVisibleIndex = i;
      }
    } else {
      allVisible = false;
    }
  }

  if (firstVisibleIndex === -1) {
    return [];
  }

  if (allVisible) {
    return [camPts.map((pt) => [pt.x, pt.y])];
  }

  const count = camPts.length;
  const clipped: [number, number][] = [];
  let inBack = false;
  let exitPt: [number, number] | null = null;

  for (let step = 0; step < count; step += 1) {
    const curr = camPts[(firstVisibleIndex + step) % count];
    const next = camPts[(firstVisibleIndex + step + 1) % count];

    if (curr.z >= 0) {
      clipped.push([curr.x, curr.y]);
      if (next.z < 0) {
        exitPt = interpolateHorizonCrossing(curr, next);
        clipped.push(exitPt);
        inBack = true;
      }
    } else if (inBack) {
      if (next.z >= 0) {
        const entryPt = interpolateHorizonCrossing(curr, next);
        if (exitPt) {
          appendHorizonArc(clipped, exitPt, entryPt);
        }
        clipped.push(entryPt);
        inBack = false;
        exitPt = null;
      }
    }
  }

  return clipped.length >= 3 ? [clipped] : [];
}

/**
 * Groups overlapping front-hemisphere pins into accessible 44px cluster markers
 * when projected closer than `minDistancePx` (e.g. Bangkok + Singapore on 375px mobile).
 */
export function clusterVisiblePins<T extends { id: string }>(
  projected: readonly ProjectedPinItem<T>[],
  minDistancePx = 38,
): PinCluster<T>[] {
  const clusters: PinCluster<T>[] = [];
  const used = new Set<number>();

  for (let i = 0; i < projected.length; i += 1) {
    if (used.has(i)) {
      continue;
    }
    const seed = projected[i];
    const members: ProjectedPinItem<T>[] = [seed];
    used.add(i);

    for (let j = i + 1; j < projected.length; j += 1) {
      if (used.has(j)) {
        continue;
      }
      const candidate = projected[j];
      if (Math.hypot(candidate.x - seed.x, candidate.y - seed.y) < minDistancePx) {
        members.push(candidate);
        used.add(j);
      }
    }

    const avgX = members.reduce((sum, item) => sum + item.x, 0) / members.length;
    const avgY = members.reduce((sum, item) => sum + item.y, 0) / members.length;

    clusters.push({
      id: members.map((item) => item.office.id).join("+"),
      x: avgX,
      y: avgY,
      items: members,
    });
  }

  return clusters;
}

/**
 * Computes responsive placement for the hover/focus side slide-out pin detail card:
 * - Mobile (< 520px stage width): switches to full-width inline card right below the 16:9 frame.
 * - Tablet / Desktop: tries right of pin, flips left if clearance < 12px, else falls back to inline.
 */
export function computePinCardPlacement(
  pinX: number,
  pinY: number,
  frameWidth: number,
  frameHeight: number,
  cardWidth: number,
  cardHeight: number,
  clearance = 12,
): PinCardPlacement {
  if (frameWidth < 520 || frameHeight < cardHeight + clearance * 2) {
    return { mode: "inline" };
  }

  const pinGap = 28;
  const maxTop = Math.max(clearance, frameHeight - cardHeight - clearance);
  const clampedTop = Math.max(
    clearance,
    Math.min(maxTop, pinY - cardHeight / 2),
  );

  const rightLeft = pinX + pinGap;
  if (rightLeft + cardWidth + clearance <= frameWidth) {
    return {
      mode: "floating",
      side: "right",
      left: rightLeft,
      top: clampedTop,
    };
  }

  const leftLeft = pinX - pinGap - cardWidth;
  if (leftLeft >= clearance) {
    return {
      mode: "floating",
      side: "left",
      left: leftLeft,
      top: clampedTop,
    };
  }

  return { mode: "inline" };
}
