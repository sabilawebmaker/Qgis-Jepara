import type { AppSettings, Category, CategoryIconKey, LocationCandidate } from '../types/gis';

export const ADMIN_BOOTSTRAP_EMAIL = 'masgtc28@gmail.com';

// Pusat geografis Kabupaten / Kecamatan Jepara, Jawa Tengah (WGS84 / EPSG:4326)
export const JEPARA_CENTER = {
  latitude: -6.5888,
  longitude: 110.6715,
  zoom: 13,
};

export const HERO_IMAGE_URL = '/src/assets/images/hero_jepara_culinary_1797666679869.jpg';

export const JEPARA_REGIONS = [
  'Kecamatan Jepara',
  'Tahunan',
  'Mlonggo',
  'Bangsri',
  'Kedung',
  'Pecangaan',
  'Mayong',
  'Batealit',
  'Pakis Aji',
  'Kembang',
  'Keling',
  'Donorojo',
  'Karimunjawa',
  'Kalinyamatan',
  'Nalumsari',
  'Welahan',
];

export const CATEGORY_ICON_OPTIONS: Array<{ key: CategoryIconKey; label: string }> = [
  { key: 'utensils', label: 'Kuliner / Restoran' },
  { key: 'coffee', label: 'Cafe / Kopi' },
  { key: 'mountain', label: 'Wisata' },
  { key: 'waves', label: 'Pantai & Alam' },
  { key: 'ticket', label: 'Hiburan & Rekreasi' },
  { key: 'landmark', label: 'Landmark / Sejarah' },
  { key: 'trees', label: 'Taman & Ruang Hijau' },
  { key: 'building-2', label: 'Fasilitas Publik' },
  { key: 'hospital', label: 'Rumah Sakit / Medis' },
  { key: 'graduation-cap', label: 'Pendidikan / Kampus' },
  { key: 'hotel', label: 'Akomodasi / Hotel' },
  { key: 'moon', label: 'Tempat Ibadah' },
  { key: 'shopping-bag', label: 'Belanja / Sentra' },
  { key: 'camera', label: 'Spot Foto' },
  { key: 'compass', label: 'Destinasi Lain' },
  { key: 'map-pin', label: 'Umum' },
];

export const CATEGORY_IMAGE_MAP: Record<string, string> = {
  kuliner: '/src/assets/images/cat_restoran_1797666677925.jpg',
  restoran: '/src/assets/images/cat_restoran_1797666677925.jpg',
  'rumah-makan': '/src/assets/images/cat_rumah_makan_1797666680906.jpg',
  cafe: '/src/assets/images/cat_cafe_1797666678745.jpg',
  'warung-makan': '/src/assets/images/cat_warung_1797666680920.jpg',
  bakery: '/src/assets/images/cat_bakery_1797666679032.jpg',
  'food-court': '/src/assets/images/cat_restoran_1797666677925.jpg',
  pantai: '/src/assets/images/hero_jepara_culinary_1797666679869.jpg',
  'pantai-alam': '/src/assets/images/hero_jepara_culinary_1797666679869.jpg',
  wisata: '/src/assets/images/hero_jepara_culinary_1797666679869.jpg',
};

// 8 kategori utama SIG Jepara (selaras dengan palet dan ikon acuan desain)
export const INITIAL_CATEGORIES: Array<Omit<Category, 'createdAt' | 'updatedAt'>> = [
  {
    id: 'cat-kuliner',
    name: 'Kuliner',
    slug: 'kuliner',
    icon: 'utensils',
    description: 'Restoran, rumah makan, warung makan, cafe, bakery, dan pusat kuliner Jepara.',
    color: '#E67E22',
  },
  {
    id: 'cat-wisata',
    name: 'Wisata',
    slug: 'wisata',
    icon: 'mountain',
    description: 'Wisata alam, sejarah, budaya, religi, keluarga, dan edukasi.',
    color: '#239B75',
  },
  {
    id: 'cat-pantai-alam',
    name: 'Pantai & Alam',
    slug: 'pantai-alam',
    icon: 'waves',
    description: 'Pantai pesisir, pulau, air terjun, hutan wisata, dan area konservasi.',
    color: '#1E88E5',
  },
  {
    id: 'cat-hiburan',
    name: 'Hiburan & Rekreasi',
    slug: 'hiburan-rekreasi',
    icon: 'ticket',
    description: 'Taman rekreasi, kolam renang, wahana bermain, dan fasilitas olahraga.',
    color: '#0D9488',
  },
  {
    id: 'cat-fasilitas-publik',
    name: 'Fasilitas Publik',
    slug: 'fasilitas-publik',
    icon: 'building-2',
    description: 'Rumah sakit, puskesmas, sekolah, kampus, terminal, dan layanan publik.',
    color: '#3978B8',
  },
  {
    id: 'cat-landmark',
    name: 'Landmark & Ruang Publik',
    slug: 'landmark-ruang-publik',
    icon: 'landmark',
    description: 'Alun-alun, monumen, tugu, taman kota, museum, dan gedung kebudayaan.',
    color: '#7C3AED',
  },
  {
    id: 'cat-akomodasi',
    name: 'Akomodasi',
    slug: 'akomodasi',
    icon: 'hotel',
    description: 'Hotel, penginapan, homestay, villa, dan guest house di Kabupaten Jepara.',
    color: '#DB2777',
  },
  {
    id: 'cat-lainnya',
    name: 'Lainnya',
    slug: 'lainnya',
    icon: 'compass',
    description: 'Kategori tambahan yang dapat dikelola secara dinamis oleh administrator.',
    color: '#64748B',
  },
];

// Kandidat lokasi awal Kabupaten Jepara TANPA koordinat palsu & TANPA rating palsu.
// Mempertahankan seluruh 15 kandidat kuliner sebelumnya + destinasi utama Jepara.
export const INITIAL_CANDIDATES: Array<Omit<LocationCandidate, 'createdAt' | 'updatedAt'>> = [
  // Destinasi Utama Multi-Kategori
  { id: 'cand-pantai-kartini', name: 'Pantai Kartini', suggestedCategory: 'Pantai & Alam', region: 'Kecamatan Jepara', notes: 'Destinasi bahari ikonik Jepara — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-pantai-bandengan', name: 'Pantai Bandengan', suggestedCategory: 'Pantai & Alam', region: 'Kecamatan Jepara', notes: 'Wisata pantai pasir putih — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-alun-alun-jepara', name: 'Alun-Alun Jepara', suggestedCategory: 'Landmark & Ruang Publik', region: 'Kecamatan Jepara', notes: 'Ruang publik pusat Kota Jepara — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-taman-bumi-kartini', name: 'Taman Bumi Kartini', suggestedCategory: 'Hiburan & Rekreasi', region: 'Kecamatan Jepara', notes: 'Taman rekreasi kota — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-museum-ra-kartini', name: 'Museum R.A. Kartini', suggestedCategory: 'Landmark & Ruang Publik', region: 'Kecamatan Jepara', notes: 'Museum sejarah dan budaya — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-pulau-panjang', name: 'Pulau Panjang', suggestedCategory: 'Pantai & Alam', region: 'Kecamatan Jepara', notes: 'Destinasi wisata pulau dan konservasi laut — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-benteng-portugis', name: 'Benteng Portugis', suggestedCategory: 'Wisata', region: 'Donorojo', notes: 'Wisata sejarah dan pesisir — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-karimunjawa', name: 'Kepulauan Karimunjawa', suggestedCategory: 'Pantai & Alam', region: 'Karimunjawa', notes: 'Taman nasional bahari Jepara — verifikasi titik di peta.', status: 'unmapped', mappedLocationId: '' },
  // 15 Kandidat Kuliner Sebelumnya (Dimigrasi Aman)
  { id: 'cand-maribu-resto', name: 'Maribu Resto', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-yam-yam-resto', name: 'Yam Yam Resto', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-wizzmie-jepara', name: 'Wizzmie Jepara', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-purimas-3-bakery', name: 'PURIMAS 3 JEPARA CAKE & BAKERY', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-teman-menepi', name: 'Teman Menepi Coffee & Memories', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-atmosfera-coffee', name: 'Atmosfera Coffee and Eatery', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-monokopi', name: 'MONOKOPI', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-rengkot-buyut', name: 'Rengkot Buyut Restoran', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-gongsokopi', name: 'Gongsokopi', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-scj-sentra-kuliner', name: 'SCJ Sentra Kuliner Jepara', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-rm-h-ismun-6', name: 'Rumah Makan H. Ismun 6', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-ikan-bakar-sari-gendis', name: 'Ikan Bakar Sari Gendis', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-rm-sari-rasa', name: 'RM Sari Rasa', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-warung-khas-karimun', name: 'Warung Makan Khas Karimun', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
  { id: 'cand-anak-panah-kopi', name: 'Anak Panah Kopi Jepara', suggestedCategory: 'Kuliner', region: 'Kecamatan Jepara', notes: 'Kandidat kuliner awal — verifikasi titik melalui peta.', status: 'unmapped', mappedLocationId: '' },
];

export const DEFAULT_APP_SETTINGS: Omit<AppSettings, 'updatedAt'> = {
  regionName: 'Kabupaten Jepara, Jawa Tengah',
  defaultLatitude: JEPARA_CENTER.latitude,
  defaultLongitude: JEPARA_CENTER.longitude,
  defaultZoom: JEPARA_CENTER.zoom,
  researchNote:
    'SIG Jepara memetakan berbagai kategori tempat di Kabupaten Jepara dengan sistem referensi WGS84 (EPSG:4326). Titik koordinat diverifikasi langsung oleh administrator melalui peta interaktif, dan rating hanya bersumber dari ulasan pengguna atau data terverifikasi.',
  developerName: 'Tim Pengembang SIG Jepara',
  institution: 'Pengembangan Web GIS & Basis Data Spasial',
};

export function getCategoryFallbackImage(categoryNameOrSlug?: string): string | null {
  if (!categoryNameOrSlug) return null;
  const key = categoryNameOrSlug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return CATEGORY_IMAGE_MAP[key] || null;
}
