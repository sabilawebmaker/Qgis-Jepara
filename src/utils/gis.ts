import type { CsvImportRow, LocationFormInput, NominatimResult, PlaceLocation } from '../types/gis';
import { getMarkerDef, inferMarkerIconFromText } from '../lib/marker-catalog';
import { haversineDistanceKm } from './map-clustering';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function isValidDocId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function validateCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): { valid: boolean; error?: string } {
  if (
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude)
  ) {
    return {
      valid: false,
      error: 'Titik lokasi wajib dipilih pada peta sebelum menyimpan data.',
    };
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { valid: false, error: 'Latitude harus berada pada rentang -90 hingga 90.' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { valid: false, error: 'Longitude harus berada pada rentang -180 hingga 180.' };
  }
  return { valid: true };
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateLocationForm(input: LocationFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (name.length < 2) {
    errors.name = 'Nama tempat minimal 2 karakter.';
  } else if (name.length > 120) {
    errors.name = 'Nama tempat maksimal 120 karakter.';
  }

  if (!input.categoryId.trim()) {
    errors.categoryId = 'Kategori wajib dipilih.';
  }

  const coordCheck = validateCoordinates(input.latitude, input.longitude);
  if (!coordCheck.valid && coordCheck.error) {
    errors.coordinates = coordCheck.error;
  }

  if (input.address.length > 300) errors.address = 'Alamat maksimal 300 karakter.';
  if (input.description.length > 2000) errors.description = 'Deskripsi maksimal 2.000 karakter.';
  if (input.phone.length > 40) errors.phone = 'Nomor telepon maksimal 40 karakter.';
  if (input.website.trim() && !isSafeImageUrl(input.website)) {
    errors.website = 'URL website harus diawali https:// atau http://.';
  }
  if (input.openingHours.length > 120) errors.openingHours = 'Jam operasional maksimal 120 karakter.';
  if (!isSafeImageUrl(input.imageUrl)) {
    errors.imageUrl = 'URL foto harus diawali https:// atau http://.';
  }
  if (input.rating !== null && (Number.isNaN(input.rating) || input.rating < 1 || input.rating > 5)) {
    errors.rating = 'Rating terverifikasi harus bernilai antara 1 hingga 5.';
  }
  return errors;
}

export function formatCoord(value: number | null | undefined, digits = 6): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function formatRatingText(rating: number | null | undefined, count?: number): string {
  if (rating === null || rating === undefined || !Number.isFinite(rating) || rating <= 0) {
    return 'Belum ada rating';
  }
  const formatted = rating.toFixed(1);
  if (count && count > 0) {
    return `${formatted} (${count.toLocaleString('id-ID')} ulasan)`;
  }
  return formatted;
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function buildGoogleMapsUrl(latitude: number, longitude: number, label?: string): string {
  const coords = `${latitude},${longitude}`;
  if (label && label.trim()) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coords)}`;
  }
  return `https://www.google.com/maps?q=${encodeURIComponent(coords)}`;
}

export function mapNominatimResponse(rawItems: unknown): NominatimResult[] {
  if (!Array.isArray(rawItems)) return [];
  const results: NominatimResult[] = [];
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const lat = Number(obj.lat);
    const lon = Number(obj.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const displayName = typeof obj.display_name === 'string' ? obj.display_name : '';
    if (!displayName) continue;
    const parts = displayName.split(',').map((p) => p.trim()).filter(Boolean);
    const shortName = parts.slice(0, 2).join(', ') || displayName;
    results.push({
      placeId: String(obj.place_id ?? `${lat}-${lon}`),
      displayName,
      shortName,
      latitude: lat,
      longitude: lon,
      type: typeof obj.type === 'string' ? obj.type : 'place',
    });
  }
  return results;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportLocationsToCsv(locations: PlaceLocation[]): string {
  const headers = [
    'name',
    'category',
    'region',
    'address',
    'description',
    'latitude',
    'longitude',
    'phone',
    'website',
    'opening_hours',
    'image_url',
    'icon',
    'is_published',
  ];
  const rows = locations.map((loc) =>
    [
      loc.name,
      loc.categoryName,
      loc.region,
      loc.address,
      loc.description,
      loc.latitude,
      loc.longitude,
      loc.phone,
      loc.website,
      loc.openingHours,
      loc.imageUrl,
      loc.markerIcon || '',
      loc.isPublished ? 'true' : 'false',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [headers.join(','), ...rows].join('\r\n');
}

export function buildCsvTemplate(): string {
  const headers = [
    'name',
    'category',
    'region',
    'address',
    'description',
    'latitude',
    'longitude',
    'phone',
    'website',
    'opening_hours',
    'image_url',
    'icon',
    'is_published',
  ];
  const exampleUnmapped = [
    'Contoh Cafe Pesisir Jepara',
    'Kuliner',
    'Kecamatan Jepara',
    'Kabupaten Jepara, Jawa Tengah',
    'Kedai kopi dan tempat nongkrong — kolom icon boleh dikosongkan agar dipilih otomatis.',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'true',
  ]
    .map(escapeCsvCell)
    .join(',');
  return [headers.join(','), exampleUnmapped].join('\r\n');
}

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseLocationsCsv(csvText: string): CsvImportRow[] {
  const normalized = csvText.replace(/^\uFEFF/, '').trim();
  if (!normalized) return [];

  const lines = normalized.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];

  const headerCells = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const indexOf = (...names: string[]) => headerCells.findIndex((header) => names.includes(header));

  const nameIdx = indexOf('name', 'nama', 'nama_tempat');
  const catIdx = indexOf('category', 'kategori');
  const regionIdx = indexOf('region', 'wilayah', 'kecamatan');
  const addrIdx = indexOf('address', 'alamat');
  const descIdx = indexOf('description', 'deskripsi');
  const latIdx = indexOf('latitude', 'lat');
  const lngIdx = indexOf('longitude', 'lng', 'lon');
  const phoneIdx = indexOf('phone', 'telepon', 'no_telp');
  const webIdx = indexOf('website', 'url');
  const hoursIdx = indexOf('opening_hours', 'jam_operasional', 'hours');
  const imgIdx = indexOf('image_url', 'foto', 'image');
  const iconIdx = indexOf('icon', 'ikon', 'marker_icon');
  const pubIdx = indexOf('is_published', 'published', 'status');

  const get = (cells: string[], idx: number) => (idx >= 0 ? (cells[idx] ?? '').trim() : '');

  const parsed: CsvImportRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const name = get(cells, nameIdx);
    const categoryName = get(cells, catIdx) || 'Lainnya';
    const region = get(cells, regionIdx) || 'Kecamatan Jepara';
    const address = get(cells, addrIdx);
    const description = get(cells, descIdx);
    const phone = get(cells, phoneIdx);
    const website = get(cells, webIdx);
    const openingHours = get(cells, hoursIdx);
    const imageUrl = get(cells, imgIdx);
    const explicitIcon = get(cells, iconIdx);
    const autoIconKey = inferMarkerIconFromText(name, categoryName, description, explicitIcon);
    const iconDef = getMarkerDef(autoIconKey);
    const pubRaw = get(cells, pubIdx).toLowerCase();
    const isPublished =
      pubRaw === '' ? true : pubRaw !== 'false' && pubRaw !== '0' && pubRaw !== 'draft';

    const latRaw = get(cells, latIdx);
    const lngRaw = get(cells, lngIdx);
    const hasLat = latRaw !== '';
    const hasLng = lngRaw !== '';

    const errors: string[] = [];
    if (name.length < 2) errors.push('Nama tempat wajib minimal 2 karakter.');
    if (imageUrl && !isSafeImageUrl(imageUrl)) errors.push('URL foto tidak valid.');
    if (website && !isSafeImageUrl(website)) errors.push('URL website tidak valid.');

    let latitude: number | null = null;
    let longitude: number | null = null;
    let target: 'location' | 'candidate' = 'candidate';

    if (hasLat || hasLng) {
      const parsedLat = Number(latRaw);
      const parsedLng = Number(lngRaw);
      const coordValidation = validateCoordinates(
        hasLat ? parsedLat : null,
        hasLng ? parsedLng : null,
      );
      if (!coordValidation.valid) {
        errors.push(coordValidation.error || 'Koordinat tidak valid.');
      } else {
        latitude = parsedLat;
        longitude = parsedLng;
        target = 'location';
      }
    }

    parsed.push({
      rowNumber: i + 1,
      name,
      categoryName,
      region,
      address,
      description,
      phone,
      website,
      openingHours,
      imageUrl,
      markerIcon: iconDef.key,
      markerColor: iconDef.color,
      latitude,
      longitude,
      isPublished,
      errors,
      target,
    });
  }
  return parsed;
}

export function filterAndSortLocations(
  locations: PlaceLocation[],
  options: {
    search?: string;
    categoryId?: string;
    region?: string;
    minRating?: number;
    sort?: 'name-asc' | 'name-desc' | 'newest' | 'rating' | 'nearest';
    userCoords?: { latitude: number; longitude: number } | null;
    onlyPublished?: boolean;
  },
): PlaceLocation[] {
  const query = (options.search ?? '').toLowerCase().trim();
  const categoryId = options.categoryId ?? 'all';
  const region = options.region ?? 'all';
  const minRating = options.minRating ?? 0;

  const filtered = locations.filter((loc) => {
    if (options.onlyPublished && !loc.isPublished) return false;
    if (categoryId !== 'all' && loc.categoryId !== categoryId) return false;
    if (region !== 'all' && (loc.region || '').toLowerCase() !== region.toLowerCase()) return false;
    if (minRating > 0 && (loc.rating === null || loc.rating < minRating)) return false;
    if (!query) return true;
    return (
      loc.name.toLowerCase().includes(query) ||
      loc.categoryName.toLowerCase().includes(query) ||
      (loc.region || '').toLowerCase().includes(query) ||
      loc.address.toLowerCase().includes(query) ||
      loc.description.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered];
  if (options.sort === 'name-desc') {
    sorted.sort((a, b) => b.name.localeCompare(a.name, 'id'));
  } else if (options.sort === 'newest') {
    sorted.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } else if (options.sort === 'rating') {
    sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  } else if (options.sort === 'nearest' && options.userCoords) {
    const { latitude, longitude } = options.userCoords;
    sorted.sort(
      (a, b) =>
        haversineDistanceKm(latitude, longitude, a.latitude, a.longitude) -
        haversineDistanceKm(latitude, longitude, b.latitude, b.longitude),
    );
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }
  return sorted;
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safeSize;
  return {
    items: items.slice(startIndex, startIndex + safeSize),
    currentPage,
    totalPages,
    totalItems: items.length,
    startItem: items.length === 0 ? 0 : startIndex + 1,
    endItem: Math.min(startIndex + safeSize, items.length),
  };
}
