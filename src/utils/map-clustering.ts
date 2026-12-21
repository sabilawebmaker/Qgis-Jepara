import type { PlaceLocation } from '../types/gis';

/**
 * Menghitung jarak garis lurus (km) menggunakan rumus Haversine.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Proyeksi Web Mercator sederhana ke koordinat piksel global pada zoom tertentu.
 */
export function latLngToWorldPixel(
  lat: number,
  lng: number,
  zoom: number,
): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clamped = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const y = (0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export interface MapClusterItem {
  type: 'cluster';
  id: string;
  latitude: number;
  longitude: number;
  locations: PlaceLocation[];
}

export interface MapSingleItem {
  type: 'location';
  id: string;
  location: PlaceLocation;
  x: number;
  y: number;
  showLabel: boolean;
}

export type MapRenderEntry = MapClusterItem | MapSingleItem;

/**
 * Mengelompokkan marker yang sangat berdekatan pada zoom jauh
 * dan menerapkan collision avoidance agar label nama tempat tidak bertumpuk.
 */
export function buildMapEntries(
  locations: PlaceLocation[],
  zoom: number,
  selectedId: string | null,
): MapRenderEntry[] {
  if (locations.length === 0) return [];

  const shouldCluster = zoom <= 11 && locations.length > 6;
  const clusterRadiusPx = zoom <= 10 ? 52 : 40;

  if (shouldCluster) {
    const visited = new Set<string>();
    const result: MapRenderEntry[] = [];
    const projected = locations.map((loc) => ({
      loc,
      ...latLngToWorldPixel(loc.latitude, loc.longitude, zoom),
    }));

    for (let i = 0; i < projected.length; i += 1) {
      const current = projected[i];
      if (visited.has(current.loc.id)) continue;

      if (current.loc.id === selectedId) {
        visited.add(current.loc.id);
        result.push({
          type: 'location',
          id: current.loc.id,
          location: current.loc,
          x: current.x,
          y: current.y,
          showLabel: true,
        });
        continue;
      }

      const group: PlaceLocation[] = [current.loc];
      visited.add(current.loc.id);
      for (let j = i + 1; j < projected.length; j += 1) {
        const candidate = projected[j];
        if (visited.has(candidate.loc.id) || candidate.loc.id === selectedId) continue;
        const dist = Math.hypot(current.x - candidate.x, current.y - candidate.y);
        if (dist <= clusterRadiusPx) {
          group.push(candidate.loc);
          visited.add(candidate.loc.id);
        }
      }

      if (group.length > 1) {
        const avgLat = group.reduce((sum, l) => sum + l.latitude, 0) / group.length;
        const avgLng = group.reduce((sum, l) => sum + l.longitude, 0) / group.length;
        result.push({
          type: 'cluster',
          id: `cluster-${group.map((g) => g.id).slice(0, 3).join('-')}`,
          latitude: avgLat,
          longitude: avgLng,
          locations: group,
        });
      } else {
        result.push({
          type: 'location',
          id: current.loc.id,
          location: current.loc,
          x: current.x,
          y: current.y,
          showLabel: current.loc.isFeatured,
        });
      }
    }
    return result;
  }

  // Non-clustered mode: resolve label visibility with priority & bounding box collision check
  const items = locations.map((loc) => ({
    loc,
    ...latLngToWorldPixel(loc.latitude, loc.longitude, zoom),
  }));

  // Priority: selected > featured > higher ratingCount > shorter name
  items.sort((a, b) => {
    const aSel = a.loc.id === selectedId ? 1 : 0;
    const bSel = b.loc.id === selectedId ? 1 : 0;
    if (aSel !== bSel) return bSel - aSel;
    const aFeat = a.loc.isFeatured ? 1 : 0;
    const bFeat = b.loc.isFeatured ? 1 : 0;
    if (aFeat !== bFeat) return bFeat - aFeat;
    if (b.loc.ratingCount !== a.loc.ratingCount) return b.loc.ratingCount - a.loc.ratingCount;
    return a.loc.name.localeCompare(b.loc.name, 'id');
  });

  const placedBoxes: Array<{ left: number; right: number; top: number; bottom: number }> = [];
  const entries: MapRenderEntry[] = [];

  for (const item of items) {
    const isSelected = item.loc.id === selectedId;
    const estWidth = Math.min(185, Math.max(85, item.loc.name.length * 7 + 44));
    const estHeight = 32;
    const box = {
      left: item.x - 16,
      right: item.x + estWidth,
      top: item.y - estHeight / 2,
      bottom: item.y + estHeight / 2,
    };

    const allowLabelByZoom = zoom >= 12 || isSelected || item.loc.isFeatured;
    const collides = placedBoxes.some(
      (b) =>
        !(
          box.right < b.left ||
          box.left > b.right ||
          box.bottom < b.top ||
          box.top > b.bottom
        ),
    );

    const showLabel = isSelected || (allowLabelByZoom && !collides);
    if (showLabel) {
      placedBoxes.push(box);
    }

    entries.push({
      type: 'location',
      id: item.loc.id,
      location: item.loc,
      x: item.x,
      y: item.y,
      showLabel,
    });
  }

  return entries;
}
