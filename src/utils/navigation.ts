import { haversineDistanceKm } from './map-clustering';
import type { RouteOption, RouteStep } from '../types/gis';

export type GpsAccuracyTier = 'high' | 'medium' | 'low';

export const GPS_MAX_AGE_MS = 60_000;
export const OFF_ROUTE_THRESHOLD_METERS = 65;

/**
 * Validasi agar koordinat GPS yang sudah kadaluarsa dari sesi/cache lama tidak dipakai sebagai lokasi aktual.
 */
export function isFreshGpsFix(
  timestamp: number,
  maxAgeMs: number = GPS_MAX_AGE_MS,
  now: number = Date.now(),
): boolean {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return false;
  const age = now - timestamp;
  // Toleransi clock skew kecil (-5000ms) dari perangkat mobile
  return age >= -5_000 && age <= maxAgeMs;
}

export function classifyGpsAccuracy(accuracyMeters: number): {
  tier: GpsAccuracyTier;
  label: string;
} {
  if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    return { tier: 'low', label: 'Akurasi GPS belum diketahui' };
  }
  const rounded = Math.round(accuracyMeters);
  if (accuracyMeters <= 25) {
    return { tier: 'high', label: `Akurasi tinggi (±${rounded} m)` };
  }
  if (accuracyMeters <= 65) {
    return { tier: 'medium', label: `Akurasi sedang (±${rounded} m)` };
  }
  return {
    tier: 'low',
    label: `Akurasi rendah (±${rounded} m) — mencari sinyal lebih akurat`,
  };
}

/**
 * Menghitung jarak terdekat (dalam meter) dari titik pengguna [lat, lng]
 * ke garis rute GeoJSON [[lng, lat], ...] menggunakan proyeksi lokal equirectangular.
 */
export function distanceToPolylineMeters(
  lat: number,
  lng: number,
  geometry: Array<[number, number]>,
): { distanceMeters: number; nearestSegmentIndex: number; t: number } {
  if (geometry.length === 0) {
    return { distanceMeters: Number.POSITIVE_INFINITY, nearestSegmentIndex: 0, t: 0 };
  }
  if (geometry.length === 1) {
    const [glng, glat] = geometry[0];
    return {
      distanceMeters: haversineDistanceKm(lat, lng, glat, glng) * 1000,
      nearestSegmentIndex: 0,
      t: 0,
    };
  }

  const cosLat = Math.cos((lat * Math.PI) / 180);
  const metersPerDegLat = 111_320;
  const metersPerDegLng = 111_320 * Math.max(0.0001, cosLat);

  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestIdx = 0;
  let bestT = 0;

  for (let i = 0; i < geometry.length - 1; i++) {
    const [x1Lng, y1Lat] = geometry[i];
    const [x2Lng, y2Lat] = geometry[i + 1];

    const ax = (x1Lng - lng) * metersPerDegLng;
    const ay = (y1Lat - lat) * metersPerDegLat;
    const bx = (x2Lng - lng) * metersPerDegLng;
    const by = (y2Lat - lat) * metersPerDegLat;

    const dx = bx - ax;
    const dy = by - ay;
    const segLenSq = dx * dx + dy * dy;

    let t = 0;
    if (segLenSq > 0) {
      t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / segLenSq));
    }

    const px = ax + t * dx;
    const py = ay + t * dy;
    const distSq = px * px + py * py;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIdx = i;
      bestT = t;
    }
  }

  return {
    distanceMeters: Math.sqrt(bestDistSq),
    nearestSegmentIndex: bestIdx,
    t: bestT,
  };
}

export function isOffRoute(
  lat: number,
  lng: number,
  geometry: Array<[number, number]>,
  thresholdMeters: number = OFF_ROUTE_THRESHOLD_METERS,
): boolean {
  if (geometry.length < 2) return false;
  return distanceToPolylineMeters(lat, lng, geometry).distanceMeters > thresholdMeters;
}

/**
 * Menghitung sisa jarak dan estimasi waktu tersisa secara jujur dari rasio kecepatan rute OSRM asli.
 */
export function estimateRemainingProgress(
  lat: number,
  lng: number,
  route: RouteOption,
): { remainingDistanceMeters: number; remainingDurationSeconds: number; distanceFromRouteMeters: number } {
  const geom = route.geometry;
  if (geom.length < 2 || route.distanceMeters <= 0) {
    return {
      remainingDistanceMeters: route.distanceMeters,
      remainingDurationSeconds: route.durationSeconds,
      distanceFromRouteMeters: 0,
    };
  }

  const { distanceMeters: offMeters, nearestSegmentIndex, t } = distanceToPolylineMeters(lat, lng, geom);
  const segStart = geom[nearestSegmentIndex];
  const segEnd = geom[nearestSegmentIndex + 1];

  // Sisa panjang segmen aktif
  let remaining =
    haversineDistanceKm(segStart[1], segStart[0], segEnd[1], segEnd[0]) * 1000 * (1 - t);

  for (let i = nearestSegmentIndex + 1; i < geom.length - 1; i++) {
    remaining += haversineDistanceKm(geom[i][1], geom[i][0], geom[i + 1][1], geom[i + 1][0]) * 1000;
  }

  const remainingDistanceMeters = Math.max(0, Math.min(route.distanceMeters * 1.2, remaining));
  const avgSecondsPerMeter = route.durationSeconds / Math.max(1, route.distanceMeters);
  const remainingDurationSeconds = Math.max(0, remainingDistanceMeters * avgSecondsPerMeter);

  return {
    remainingDistanceMeters,
    remainingDurationSeconds,
    distanceFromRouteMeters: offMeters,
  };
}

/**
 * Menentukan langkah manuver berikutnya dari koordinat asli OSRM (`step.location`).
 * Mengembalikan null bila routing engine tidak menyertakan koordinat manuver.
 */
export function findNextManeuverStep(
  lat: number,
  lng: number,
  steps: RouteStep[],
): { step: RouteStep; index: number; distanceMeters: number } | null {
  if (!steps || steps.length === 0) return null;

  const stepsWithLoc = steps
    .map((step, index) => ({ step, index }))
    .filter((item) => Array.isArray(item.step.location) && item.step.location.length === 2);

  if (stepsWithLoc.length === 0) {
    return { step: steps[0], index: 0, distanceMeters: steps[0].distanceMeters };
  }

  // Cari titik manuver terdekat yang belum terlewati (jarak > 20m jika ada langkah selanjutnya)
  let closestIdx = 0;
  let closestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < stepsWithLoc.length; i++) {
    const [mlng, mlat] = stepsWithLoc[i].step.location!;
    const d = haversineDistanceKm(lat, lng, mlat, mlng) * 1000;
    if (d < closestDist) {
      closestDist = d;
      closestIdx = i;
    }
  }

  // Jika pengguna sudah berada tepat di titik manuver (< 22m), arahkan ke langkah berikutnya
  const chosen =
    closestDist < 22 && closestIdx + 1 < stepsWithLoc.length
      ? stepsWithLoc[closestIdx + 1]
      : stepsWithLoc[closestIdx];

  const [tlng, tlat] = chosen.step.location!;
  return {
    step: chosen.step,
    index: chosen.index,
    distanceMeters: haversineDistanceKm(lat, lng, tlat, tlng) * 1000,
  };
}

export function formatEtaClock(remainingSeconds: number, now: number = Date.now()): string {
  if (!Number.isFinite(remainingSeconds) || remainingSeconds < 0) return '—';
  const eta = new Date(now + remainingSeconds * 1000);
  const hh = String(eta.getHours()).padStart(2, '0');
  const mm = String(eta.getMinutes()).padStart(2, '0');
  return `${hh}.${mm}`;
}

/**
 * Mengonversi akurasi radius GPS (meter) ke radius lingkaran piksel Web Mercator pada zoom & latitude aktif.
 */
export function metersToMapPixels(meters: number, latitude: number, zoom: number): number {
  if (!Number.isFinite(meters) || meters <= 0) return 18;
  const metersPerPixel =
    (156_543.03392 * Math.cos((latitude * Math.PI) / 180)) / Math.pow(2, zoom);
  const px = meters / Math.max(0.01, metersPerPixel);
  return Math.max(18, Math.min(180, px));
}
