import type { RouteMode, RouteOption, RouteStep } from '../types/gis';

interface Coords {
  latitude: number;
  longitude: number;
}

const ROUTE_ENDPOINTS: Record<RouteMode, string> = {
  driving: 'https://router.project-osrm.org/route/v1/driving',
  bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/bike',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
};

function formatManeuver(type?: string, modifier?: string, name?: string): string {
  const street = name && name.trim() ? ` ke ${name.trim()}` : '';
  const modMap: Record<string, string> = {
    left: 'Belok kiri',
    right: 'Belok kanan',
    'sharp left': 'Belok tajam ke kiri',
    'sharp right': 'Belok tajam ke kanan',
    'slight left': 'Ambil sedikit ke kiri',
    'slight right': 'Ambil sedikit ke kanan',
    straight: 'Lurus terus',
    uturn: 'Putar balik',
  };
  if (type === 'depart') return `Berangkat${street || ' menuju rute utama'}`;
  if (type === 'arrive') return 'Tiba di lokasi tujuan';
  if (type === 'roundabout' || type === 'rotary') return `Masuk bundaran${street}`;
  if (modifier && modMap[modifier]) return `${modMap[modifier]}${street}`;
  return street ? `Lanjutkan${street}` : 'Lanjutkan perjalanan';
}

export async function fetchRoutes(
  origin: Coords,
  destination: Coords,
  mode: RouteMode = 'driving',
  signal?: AbortSignal,
): Promise<RouteOption[]> {
  const coordsPath = `${origin.longitude.toFixed(6)},${origin.latitude.toFixed(6)};${destination.longitude.toFixed(6)},${destination.latitude.toFixed(6)}`;
  const url = `${ROUTE_ENDPOINTS[mode]}/${coordsPath}?overview=full&geometries=geojson&alternatives=true&steps=true`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error('Layanan rute sementara tidak tersedia.');
  }

  const data = (await response.json()) as {
    code?: string;
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: Array<[number, number]> };
      legs?: Array<{
        summary?: string;
        steps?: Array<{
          distance?: number;
          name?: string;
          maneuver?: {
            type?: string;
            modifier?: string;
            location?: [number, number];
          };
        }>;
      }>;
    }>;
  };

  if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('Rute tidak ditemukan di antara dua titik tersebut.');
  }

  return data.routes.slice(0, 3).map((r, idx) => {
    const leg = r.legs?.[0];
    const steps: RouteStep[] = (leg?.steps ?? [])
      .map((s) => ({
        instruction: formatManeuver(s.maneuver?.type, s.maneuver?.modifier, s.name),
        distanceMeters: Number(s.distance ?? 0),
        streetName: String(s.name ?? ''),
        location:
          Array.isArray(s.maneuver?.location) && s.maneuver!.location.length === 2
            ? ([Number(s.maneuver!.location[0]), Number(s.maneuver!.location[1])] as [number, number])
            : undefined,
        type: s.maneuver?.type,
        modifier: s.maneuver?.modifier,
      }))
      .slice(0, 60);

    return {
      id: `${mode}-${idx}`,
      mode,
      distanceMeters: Number(r.distance ?? 0),
      durationSeconds: Number(r.duration ?? 0),
      geometry: r.geometry?.coordinates ?? [],
      steps,
      summary: leg?.summary?.trim() || (idx === 0 ? 'Rute Tercepat' : `Alternatif ${idx}`),
    };
  });
}

export function formatRouteDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatRouteDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} mnt`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} j ${mins} mnt` : `${hours} jam`;
}
