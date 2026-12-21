import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvTemplate,
  buildGoogleMapsUrl,
  exportLocationsToCsv,
  filterAndSortLocations,
  formatDistanceKm,
  formatRatingText,
  mapNominatimResponse,
  paginateItems,
  parseLocationsCsv,
  slugify,
  validateCoordinates,
  validateLocationForm,
} from './gis';
import { buildMapEntries, haversineDistanceKm } from './map-clustering';
import { getMarkerAssetUrl, getMarkerDef, hasMarkerAsset, inferMarkerIconFromText, MARKER_CATALOG } from '../lib/marker-catalog';
import { formatRouteDistance, formatRouteDuration } from '../lib/routing';
import {
  classifyGpsAccuracy,
  distanceToPolylineMeters,
  estimateRemainingProgress,
  findNextManeuverStep,
  formatEtaClock,
  isFreshGpsFix,
  isOffRoute,
  metersToMapPixels,
} from './navigation';
import type { PlaceLocation, RouteOption } from '../types/gis';

const sampleLocations: PlaceLocation[] = [
  {
    id: 'loc-1',
    name: 'Pantai Kartini',
    slug: 'pantai-kartini',
    categoryId: 'cat-pantai-alam',
    categoryName: 'Pantai & Alam',
    region: 'Kecamatan Jepara',
    address: 'Bulu, Jepara',
    description: 'Wisata bahari',
    latitude: -6.5902,
    longitude: 110.6542,
    phone: '',
    website: '',
    openingHours: '07.00 - 18.00',
    imageUrl: '',
    rating: 4.7,
    ratingCount: 12,
    isFeatured: true,
    isPublished: true,
    createdBy: 'uid-1',
    createdAt: new Date('2026-01-10T00:00:00Z'),
  },
  {
    id: 'loc-2',
    name: 'Alun-Alun Jepara',
    slug: 'alun-alun-jepara',
    categoryId: 'cat-landmark',
    categoryName: 'Landmark & Ruang Publik',
    region: 'Kecamatan Jepara',
    address: 'Jl. Kartini, Jepara',
    description: 'Ruang publik',
    latitude: -6.5903,
    longitude: 110.6545,
    phone: '',
    website: '',
    openingHours: '24 Jam',
    imageUrl: '',
    rating: null,
    ratingCount: 0,
    isFeatured: false,
    isPublished: true,
    createdBy: 'uid-1',
    createdAt: new Date('2026-01-15T00:00:00Z'),
  },
];

test('slugify and rating formatting remain honest when unrated', () => {
  assert.equal(slugify('Alun-Alun Jepara #1'), 'alun-alun-jepara-1');
  assert.equal(formatRatingText(null, 0), 'Belum ada rating');
  assert.equal(formatRatingText(4.6, 25), '4.6 (25 ulasan)');
});

test('validateCoordinates and validateLocationForm enforce strict bounds', () => {
  assert.equal(validateCoordinates(-6.5888, 110.6715).valid, true);
  assert.equal(validateCoordinates(null, 110.6715).valid, false);
  const errors = validateLocationForm({
    name: 'X',
    categoryId: '',
    region: '',
    address: '',
    description: '',
    phone: '',
    website: 'javascript:alert(1)',
    openingHours: '',
    imageUrl: 'javascript:alert(1)',
    latitude: null,
    longitude: null,
    rating: 6,
    ratingCount: 0,
    isFeatured: false,
    isPublished: true,
  });
  assert.ok(errors.name);
  assert.ok(errors.categoryId);
  assert.ok(errors.coordinates);
  assert.ok(errors.website);
  assert.ok(errors.rating);
});

test('haversineDistanceKm and formatDistanceKm compute real geographic distance', () => {
  const dist = haversineDistanceKm(-6.5888, 110.6715, -6.5902, 110.6542);
  assert.ok(dist > 1 && dist < 3);
  assert.equal(formatDistanceKm(0.45), '450 m');
  assert.equal(formatDistanceKm(2.34), '2.3 km');
});

test('buildMapEntries clusters dense points on low zoom and avoids overlapping labels on close zoom', () => {
  const many: PlaceLocation[] = Array.from({ length: 8 }, (_, idx) => ({
    ...sampleLocations[0],
    id: `loc-${idx}`,
    name: `Lokasi ${idx}`,
    latitude: -6.59 + idx * 0.0001,
    longitude: 110.66 + idx * 0.0001,
    isFeatured: idx === 0,
  }));
  const clustered = buildMapEntries(many, 10, null);
  assert.ok(clustered.some((e) => e.type === 'cluster'));

  const labeled = buildMapEntries(sampleLocations, 14, 'loc-2');
  const selectedEntry = labeled.find((e) => e.id === 'loc-2');
  assert.equal(selectedEntry?.type, 'location');
  if (selectedEntry?.type === 'location') {
    assert.equal(selectedEntry.showLabel, true);
  }
});

test('CSV export, template, and import support region and website fields', () => {
  const exported = exportLocationsToCsv(sampleLocations);
  const parsed = parseLocationsCsv(exported);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].region, 'Kecamatan Jepara');
  assert.equal(parsed[0].target, 'location');

  const tpl = parseLocationsCsv(buildCsvTemplate());
  assert.equal(tpl[0].target, 'candidate');
  assert.equal(tpl[0].errors.length, 0);
});

test('filterAndSortLocations filters by region, minRating, and nearest coordinates', () => {
  const ratedOnly = filterAndSortLocations(sampleLocations, { minRating: 4 });
  assert.equal(ratedOnly.length, 1);
  assert.equal(ratedOnly[0].id, 'loc-1');

  const nearest = filterAndSortLocations(sampleLocations, {
    sort: 'nearest',
    userCoords: { latitude: -6.5903, longitude: 110.6545 },
  });
  assert.equal(nearest[0].id, 'loc-2');
});

test('mapNominatimResponse, paginateItems, and buildGoogleMapsUrl work cleanly', () => {
  const mapped = mapNominatimResponse([
    { place_id: 1, display_name: 'Pantai Kartini, Jepara', lat: '-6.5902', lon: '110.6542' },
    { place_id: 2, display_name: 'Bad', lat: 'NaN', lon: '110' },
  ]);
  assert.equal(mapped.length, 1);
  const p = paginateItems([1, 2, 3, 4], 2, 2);
  assert.deepEqual(p.items, [3, 4]);
  assert.equal(
    buildGoogleMapsUrl(-6.5902, 110.6542, 'Pantai Kartini'),
    'https://www.google.com/maps/dir/?api=1&destination=-6.5902%2C110.6542',
  );
});

test('inferMarkerIconFromText and CSV parsing detect 3D icons from descriptions', () => {
  assert.equal(inferMarkerIconFromText('Kopi Tiro', 'Cafe', 'Kedai kopi santai'), 'cafe');
  assert.equal(inferMarkerIconFromText('Pantai Bandengan', 'Wisata', 'Pesisir pasir putih'), 'pantai');
  assert.equal(inferMarkerIconFromText('RSUD RA Kartini', 'Fasilitas Publik', 'Rumah sakit daerah'), 'rumah-sakit');
  assert.equal(inferMarkerIconFromText('Museum Kartini', 'Landmark', 'Galeri sejarah'), 'museum');
  assert.equal(inferMarkerIconFromText('Villa Sunset', 'Akomodasi', 'Penginapan tepi laut'), 'akomodasi');
  assert.equal(getMarkerDef('non-existent-key').key, 'kuliner');

  const csv = [
    'nama,kategori,wilayah,alamat,deskripsi,latitude,longitude,icon',
    'Kopi Senja,Kuliner,Kecamatan Jepara,Jl. Pemuda,Kedai kopi dan tempat nongkrong,-6.588,110.671,',
    'Pantai Ombak Mati,Wisata,Kecamatan Mlonggo,Bondo,Wisata pantai pasir putih,-6.501,110.658,',
    'RSU Mitra,Fasilitas Publik,Kecamatan Jepara,Jl. Kartini,Layanan medis,-6.591,110.669,rumah-sakit',
  ].join('\n');
  const parsed = parseLocationsCsv(csv);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].markerIcon, 'cafe');
  assert.equal(parsed[1].markerIcon, 'pantai');
  assert.equal(parsed[2].markerIcon, 'rumah-sakit');
});

test('formatRouteDistance and formatRouteDuration format routing readouts clearly', () => {
  assert.equal(formatRouteDistance(0), '0 m');
  assert.equal(formatRouteDistance(420), '420 m');
  assert.equal(formatRouteDistance(3450), '3.5 km');
  assert.equal(formatRouteDuration(0), '—');
  assert.equal(formatRouteDuration(300), '5 mnt');
  assert.equal(formatRouteDuration(5400), '1 j 30 mnt');
  assert.equal(formatRouteDuration(3600), '1 jam');
});

test('all 35 marker catalog entries expose official PNG assets and unknown keys return null', () => {
  assert.equal(MARKER_CATALOG.length, 35);
  for (const item of MARKER_CATALOG) {
    assert.equal(hasMarkerAsset(item.key), true);
    assert.equal(getMarkerAssetUrl(item.key), `/assets/markers/${item.key}.png`);
  }
  assert.equal(hasMarkerAsset('unknown-category-xyz'), false);
  assert.equal(getMarkerAssetUrl('unknown-category-xyz'), null);
});

test('navigation helpers validate GPS freshness, accuracy tiers, and off-route distance', () => {
  const now = 1_700_000_000_000;
  assert.equal(isFreshGpsFix(now - 10_000, 60_000, now), true);
  assert.equal(isFreshGpsFix(now - 120_000, 60_000, now), false);
  assert.equal(isFreshGpsFix(0, 60_000, now), false);

  assert.equal(classifyGpsAccuracy(12).tier, 'high');
  assert.equal(classifyGpsAccuracy(40).tier, 'medium');
  assert.equal(classifyGpsAccuracy(120).tier, 'low');

  const routeLine: Array<[number, number]> = [
    [110.6684, -6.5882],
    [110.6684, -6.5982],
  ];
  const onLine = distanceToPolylineMeters(-6.5932, 110.6684, routeLine);
  assert.ok(onLine.distanceMeters < 1);
  assert.equal(isOffRoute(-6.5932, 110.6684, routeLine, 65), false);

  // Move ~111m east (~0.001 deg lng near equator)
  const offLine = distanceToPolylineMeters(-6.5932, 110.6694, routeLine);
  assert.ok(offLine.distanceMeters > 90 && offLine.distanceMeters < 125);
  assert.equal(isOffRoute(-6.5932, 110.6694, routeLine, 65), true);
});

test('navigation progress, next maneuver step, ETA clock, and pixel radius compute honestly', () => {
  const sampleRoute: RouteOption = {
    id: 'r-1',
    mode: 'driving',
    distanceMeters: 1113,
    durationSeconds: 180,
    summary: 'Jl. Kartini',
    geometry: [
      [110.6684, -6.5882],
      [110.6684, -6.5982],
    ],
    steps: [
      {
        instruction: 'Berangkat ke selatan',
        streetName: 'Jl. Kartini',
        distanceMeters: 500,
        location: [110.6684, -6.5882],
        type: 'depart',
      },
      {
        instruction: 'Belok kanan menuju tujuan',
        streetName: 'Jl. Pemuda',
        distanceMeters: 613,
        location: [110.6684, -6.5932],
        type: 'turn',
        modifier: 'right',
      },
    ],
  };

  // Midway down the segment -> ~50% remaining
  const midProgress = estimateRemainingProgress(-6.5932, 110.6684, sampleRoute);
  assert.ok(midProgress.remainingDistanceMeters > 500 && midProgress.remainingDistanceMeters < 620);
  assert.ok(midProgress.remainingDurationSeconds > 75 && midProgress.remainingDurationSeconds < 110);

  // Right on first maneuver (< 22m) -> advances to second step
  const nextStep = findNextManeuverStep(-6.5882, 110.6684, sampleRoute.steps);
  assert.equal(nextStep?.index, 1);
  assert.equal(nextStep?.step.modifier, 'right');

  const baseDate = new Date(2026, 0, 1, 10, 15, 0).getTime();
  assert.equal(formatEtaClock(600, baseDate), '10.25');

  const pxLowZoom = metersToMapPixels(50, -6.59, 12);
  const pxHighZoom = metersToMapPixels(50, -6.59, 17);
  assert.ok(pxHighZoom >= pxLowZoom);
  assert.ok(pxLowZoom >= 18 && pxHighZoom <= 180);
});
