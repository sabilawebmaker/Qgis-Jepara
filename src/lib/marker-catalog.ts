export interface MarkerIconDef {
  key: string;
  label: string;
  group: 'Kuliner' | 'Wisata & Alam' | 'Hiburan' | 'Fasilitas Publik' | 'Landmark & Ruang Publik' | 'Akomodasi';
  description: string;
  color: string;
  darkColor: string;
  lightBg: string;
  glyph: string;
  keywords: string[];
}

/**
 * 35 ikon pin 3D modern bergaya glossy teardrop terinspirasi referensi SIG Jepara.
 * Setiap ikon memiliki nama, deskripsi, warna gradien 3D, serta kata kunci deteksi otomatis CSV.
 */
export const MARKER_CATALOG: MarkerIconDef[] = [
  // KULINER (7)
  {
    key: 'kuliner',
    label: 'Kuliner',
    group: 'Kuliner',
    description: 'Tempat makan dan kuliner',
    color: '#FF7A18',
    darkColor: '#E04D01',
    lightBg: '#FFF2E8',
    glyph: '<path d="M7.5 6v5.5a2 2 0 0 0 2 2V19M9.5 6v4.5M11.5 6v5.5a2 2 0 0 1-2 2M15.5 6c1.5 1 2 2.8 2 5v2.5h-2V19" />',
    keywords: ['kuliner', 'makan', 'makanan', 'food', 'dining', 'eatery', 'sate', 'bakso', 'mie', 'soto', 'ayam', 'seafood', 'ikan bakar'],
  },
  {
    key: 'cafe',
    label: 'Cafe',
    group: 'Kuliner',
    description: 'Kedai kopi dan tempat nongkrong',
    color: '#B45309',
    darkColor: '#78350F',
    lightBg: '#FEF3E7',
    glyph: '<path d="M7 10h8v4a4 4 0 0 1-8 0v-4ZM15 11h1.5a2 2 0 1 1 0 4H15M8.5 7.5c0-1 .8-1.5.8-2.5M11.5 7.5c0-1 .8-1.5.8-2.5M6.5 18.5h9" />',
    keywords: ['cafe', 'kafe', 'kopi', 'coffee', 'coffe', 'nongkrong', 'roastery', 'espresso', 'latte', 'kedai kopi', 'angringan', 'warkop', 'monokopi', 'gongsokopi', 'bistro'],
  },
  {
    key: 'restoran',
    label: 'Restoran',
    group: 'Kuliner',
    description: 'Restoran dan tempat makan formal',
    color: '#EF4444',
    darkColor: '#B91C1C',
    lightBg: '#FEECEC',
    glyph: '<path d="M12 7.5a5.5 5.5 0 0 0-5.5 5.5v1h11v-1A5.5 5.5 0 0 0 12 7.5ZM12 5.5v2M5.5 16.5h13" />',
    keywords: ['restoran', 'restaurant', 'resto', 'bistro', 'fine dining', 'maribu', 'yam yam'],
  },
  {
    key: 'rumah-makan',
    label: 'Rumah Makan',
    group: 'Kuliner',
    description: 'Rumah makan tradisional',
    color: '#F59E0B',
    darkColor: '#D97706',
    lightBg: '#FEF7E6',
    glyph: '<path d="M6.5 13h11l-1 4.5h-9l-1-4.5ZM8.5 13l1.5-5M15.5 13l-1.5-5M5.5 13h13" />',
    keywords: ['rumah makan', 'rm ', 'warung makan', 'warung', 'warteg', 'padang', 'prasmanan', 'lesehan', 'dapur', 'tradisional'],
  },
  {
    key: 'bakery',
    label: 'Bakery',
    group: 'Kuliner',
    description: 'Toko roti dan kue',
    color: '#E09132',
    darkColor: '#A16207',
    lightBg: '#FDF4E8',
    glyph: '<path d="M6.5 13.5c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5v2a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-2ZM9.5 10l1 2.5M12.5 9.5l1 2.5" />',
    keywords: ['bakery', 'roti', 'kue', 'cake', 'pastry', 'bread', 'bolu', 'brownies', 'donat', 'purimas', 'patisserie'],
  },
  {
    key: 'food-court',
    label: 'Food Court',
    group: 'Kuliner',
    description: 'Pusat makanan dengan banyak tenant',
    color: '#8B5CF6',
    darkColor: '#6D28D9',
    lightBg: '#F3EEFF',
    glyph: '<path d="M8 10h8l-1 8H9l-1-8ZM8.5 10a2 2 0 0 1 3.5-1.5A2 2 0 0 1 15.5 10M11 10v8M13.5 10v8" />',
    keywords: ['food court', 'foodcourt', 'pujasera', 'tenant', 'bazaar', 'kuliner malam'],
  },
  {
    key: 'pusat-kuliner',
    label: 'Pusat Kuliner',
    group: 'Kuliner',
    description: 'Kawasan kuliner terpadu',
    color: '#EC4899',
    darkColor: '#BE185D',
    lightBg: '#FDECF4',
    glyph: '<circle cx="12" cy="12" r="3.5" /><path d="M6.5 7.5v9M17.5 7.5v9" />',
    keywords: ['pusat kuliner', 'sentra kuliner', 'kawasan kuliner', 'scj', 'pasar kuliner'],
  },

  // WISATA & ALAM (11)
  {
    key: 'wisata-alam',
    label: 'Wisata Alam',
    group: 'Wisata & Alam',
    description: 'Destinasi wisata alam',
    color: '#10B981',
    darkColor: '#047857',
    lightBg: '#E7F8F2',
    glyph: '<path d="M5.5 17 10 9l3 5 2-3 3.5 6h-13Z" />',
    keywords: ['wisata alam', 'bukit', 'gunung', 'puncak', 'viewpoint', 'lembah', 'goa', 'gua', 'panorama', 'wisata'],
  },
  {
    key: 'wisata-sejarah',
    label: 'Wisata Sejarah',
    group: 'Wisata & Alam',
    description: 'Situs sejarah dan bersejarah',
    color: '#0D9488',
    darkColor: '#0F766E',
    lightBg: '#E6F6F4',
    glyph: '<path d="M6 17h12M7.5 10.5v6.5M12 10.5v6.5M16.5 10.5v6.5M5.5 10.5 12 6.5l6.5 4h-13Z" />',
    keywords: ['sejarah', 'bersejarah', 'benteng', 'portugis', 'candi', 'situs', 'kerajaan', 'peninggalan', 'makam pahlawan'],
  },
  {
    key: 'wisata-budaya',
    label: 'Wisata Budaya',
    group: 'Wisata & Alam',
    description: 'Wisata budaya dan kesenian',
    color: '#0EA5E9',
    darkColor: '#0369A1',
    lightBg: '#E8F6FE',
    glyph: '<path d="M7.5 17.5h9M9 14h6M10 10.5h4M11 7h2M8.5 17.5 12 6l3.5 11.5" />',
    keywords: ['budaya', 'seni', 'kesenian', 'ukir', 'tenun', 'batik', 'tradisi', 'adat', 'sanggar', 'desa wisata'],
  },
  {
    key: 'wisata-religi',
    label: 'Wisata Religi',
    group: 'Wisata & Alam',
    description: 'Wisata religi dan ziarah',
    color: '#65A30D',
    darkColor: '#4D7C0F',
    lightBg: '#F1F8E5',
    glyph: '<path d="M7 17v-3a5 5 0 0 1 10 0v3H7ZM12 6.5v2.5M6.5 10.5v6.5M17.5 10.5v6.5" />',
    keywords: ['religi', 'ziarah', 'wali', 'pesarean', 'mantingan', 'sunan', 'makam'],
  },
  {
    key: 'wisata-keluarga',
    label: 'Wisata Keluarga',
    group: 'Wisata & Alam',
    description: 'Rekreasi bersama keluarga',
    color: '#06B6D4',
    darkColor: '#0E7490',
    lightBg: '#E7F9FC',
    glyph: '<circle cx="9" cy="9.5" r="1.8" /><circle cx="15" cy="9.5" r="1.8" /><circle cx="12" cy="8.5" r="2" /><path d="M6.5 17a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3" />',
    keywords: ['keluarga', 'family', 'edupark', 'agro', 'petik buah'],
  },
  {
    key: 'wisata-edukasi',
    label: 'Wisata Edukasi',
    group: 'Wisata & Alam',
    description: 'Wisata edukasi dan pembelajaran',
    color: '#2563EB',
    darkColor: '#1D4ED8',
    lightBg: '#EAF1FE',
    glyph: '<path d="M6.5 8.5c1.8-.8 3.6-.8 5.5 0 1.9-.8 3.7-.8 5.5 0v8c-1.8-.8-3.6-.8-5.5 0-1.9-.8-3.7-.8-5.5 0v-8ZM12 8.5v8" />',
    keywords: ['edukasi', 'pembelajaran', 'pelatihan', 'workshop', 'perpustakaan', 'literasi', 'sains'],
  },
  {
    key: 'pantai',
    label: 'Pantai',
    group: 'Wisata & Alam',
    description: 'Pantai dan pesisir',
    color: '#16A34A',
    darkColor: '#15803D',
    lightBg: '#E8F7EE',
    glyph: '<path d="M12.5 17v-6.5M12.5 10.5c-2.5-.5-4-2.5-4.5-3.5M12.5 10.5c2-.5 3.5-2 4.5-3M12.5 10.5c1.5 1 2.5 2 3 3.5M6.5 17.5c2-.8 4-.8 6 0s4 .8 5.5 0" />',
    keywords: ['pantai', 'beach', 'pesisir', 'pasir putih', 'pantai bandengan', 'pantai kartini', 'teluk awur', 'bondoh', 'tirto samodra', 'laut'],
  },
  {
    key: 'pulau',
    label: 'Pulau',
    group: 'Wisata & Alam',
    description: 'Pulau kecil dan kepulauan',
    color: '#0284C7',
    darkColor: '#075985',
    lightBg: '#E6F4FC',
    glyph: '<path d="M6.5 9.5c1.2 1 2.4 1 3.6 0s2.4-1 3.6 0 2.4 1 3.8 0M6.5 13c1.2 1 2.4 1 3.6 0s2.4-1 3.6 0 2.4 1 3.8 0M6.5 16.5c1.2 1 2.4 1 3.6 0s2.4-1 3.6 0 2.4 1 3.8 0" />',
    keywords: ['pulau', 'kepulauan', 'island', 'karimunjawa', 'pulau panjang', 'menjangan', 'bahari', 'snorkeling', 'diving'],
  },
  {
    key: 'air-terjun',
    label: 'Air Terjun',
    group: 'Wisata & Alam',
    description: 'Air terjun dan wisata alam',
    color: '#0891B2',
    darkColor: '#155E75',
    lightBg: '#E6F6F9',
    glyph: '<path d="M7.5 7h9M10 7v8.5M12.5 7v7.5M15 7v8M6.5 17c1.8-.8 3.6-.8 5.5 0s3.7.8 5.5 0" />',
    keywords: ['air terjun', 'curug', 'waterfall', 'songgo langit', 'jurang', 'mata air', 'sungai'],
  },
  {
    key: 'hutan-wisata',
    label: 'Hutan Wisata',
    group: 'Wisata & Alam',
    description: 'Hutan wisata dan pepohonan',
    color: '#15803D',
    darkColor: '#14532D',
    lightBg: '#E8F5ED',
    glyph: '<path d="M9 17v-3M7 14l2-5 2 5H7ZM15 17v-3M12.5 14l2.5-6 2.5 6h-5Z" />',
    keywords: ['hutan', 'forest', 'pinus', 'mangrove', 'wana wisata', 'pohon', 'camping', 'perkemahan'],
  },
  {
    key: 'konservasi-alam',
    label: 'Konservasi Alam',
    group: 'Wisata & Alam',
    description: 'Kawasan konservasi dan pelestarian',
    color: '#22C55E',
    darkColor: '#15803D',
    lightBg: '#E9FBF0',
    glyph: '<path d="M12 17v-5M12 12c-3.5 0-5-2.5-5-4.5 3.5 0 5 2 5 4.5ZM12 12c3.5 0 5-2.5 5-4.5-3.5 0-5 2-5 4.5Z" />',
    keywords: ['konservasi', 'penangkaran', 'penyu', 'hiu', 'taman nasional', 'cagar alam', 'lindung'],
  },

  // HIBURAN (3)
  {
    key: 'tempat-hiburan',
    label: 'Tempat Hiburan',
    group: 'Hiburan',
    description: 'Tempat hiburan dan rekreasi',
    color: '#7C3AED',
    darkColor: '#5B21B6',
    lightBg: '#F2ECFE',
    glyph: '<rect x="6.5" y="9" width="11" height="6.5" rx="3.2" /><path d="M9.5 12.2h2M10.5 11.2v2M14.5 11.8h.01M15.8 12.8h.01" />',
    keywords: ['hiburan', 'game', 'bioskop', 'karaoke', 'wahana', 'bowling', 'billiard', 'playground', 'mall'],
  },
  {
    key: 'taman-rekreasi',
    label: 'Taman Rekreasi',
    group: 'Hiburan',
    description: 'Taman rekreasi dan wahana',
    color: '#F43F5E',
    darkColor: '#BE123C',
    lightBg: '#FEECEF',
    glyph: '<path d="M6.5 9.5h11v2a1.5 1.5 0 0 0 0 3v2h-11v-2a1.5 1.5 0 0 0 0-3v-2ZM10 9.5v7" />',
    keywords: ['taman rekreasi', 'rekreasi', 'bumi kartini', 'theme park', 'waterboom', 'waterpark', 'taman bermain', 'outbound'],
  },
  {
    key: 'kolam-renang',
    label: 'Kolam Renang',
    group: 'Hiburan',
    description: 'Kolam renang dan fasilitas renang',
    color: '#0EA5E9',
    darkColor: '#0369A1',
    lightBg: '#E7F5FE',
    glyph: '<circle cx="14.5" cy="9" r="1.4" /><path d="M8.5 12.5 12 10.5l3 1.5M6.5 16c1.5 1 3 1 4.5 0s3-1 4.5 0 2 1 2.5.5" />',
    keywords: ['kolam renang', 'renang', 'pool', 'swimming', 'tiara park', 'tirta'],
  },

  // FASILITAS PUBLIK (8)
  {
    key: 'rumah-sakit',
    label: 'Rumah Sakit',
    group: 'Fasilitas Publik',
    description: 'Rumah sakit dan layanan medis',
    color: '#DC2626',
    darkColor: '#991B1B',
    lightBg: '#FDECEC',
    glyph: '<path d="M12 7.5v9M7.5 12h9" stroke-width="3" />',
    keywords: ['rumah sakit', 'rsud', 'rsi', 'rs ', 'hospital', 'ugd', 'igd', 'medis', 'klinik'],
  },
  {
    key: 'puskesmas',
    label: 'Puskesmas',
    group: 'Fasilitas Publik',
    description: 'Puskesmas dan layanan kesehatan',
    color: '#059669',
    darkColor: '#047857',
    lightBg: '#E6F7F1',
    glyph: '<path d="M8 7v4a3 3 0 0 0 6 0V7M11 14v1.5a2.5 2.5 0 0 0 5 0v-2" /><circle cx="16" cy="12" r="1.3" />',
    keywords: ['puskesmas', 'posyandu', 'apotek', 'dokter', 'kesehatan', 'farmasi', 'bidan'],
  },
  {
    key: 'sekolah',
    label: 'Sekolah',
    group: 'Fasilitas Publik',
    description: 'Sekolah dan pendidikan',
    color: '#2563EB',
    darkColor: '#1E40AF',
    lightBg: '#EBF2FE',
    glyph: '<path d="M12 7 5.5 10.5 12 14l6.5-3.5L12 7ZM8 12.2V15c0 1.2 1.8 2 4 2s4-.8 4-2v-2.8" />',
    keywords: ['sekolah', 'sd ', 'sdn', 'smp', 'sma', 'smk', 'madrasah', 'mi ', 'mts', 'ma ', 'paud', 'tk ', 'pesantren'],
  },
  {
    key: 'kampus',
    label: 'Kampus',
    group: 'Fasilitas Publik',
    description: 'Perguruan tinggi dan universitas',
    color: '#7C3AED',
    darkColor: '#5B21B6',
    lightBg: '#F2ECFE',
    glyph: '<path d="M6 17h12M7.5 11v6M12 11v6M16.5 11v6M5.5 11 12 7l6.5 4h-13Z" />',
    keywords: ['kampus', 'universitas', 'institut', 'politeknik', 'akademi', 'stai', 'unisnu', 'perguruan tinggi', 'fakultas'],
  },
  {
    key: 'terminal',
    label: 'Terminal',
    group: 'Fasilitas Publik',
    description: 'Terminal bus dan angkutan umum',
    color: '#0D9488',
    darkColor: '#115E59',
    lightBg: '#E6F6F5',
    glyph: '<rect x="7.5" y="7" width="9" height="8.5" rx="1.8" /><path d="M7.5 12h9M9.5 17v1M14.5 17v1" />',
    keywords: ['terminal', 'bus', 'halte', 'angkutan', 'pelabuhan', 'dermaga', 'penyeberangan', 'ferry'],
  },
  {
    key: 'stasiun',
    label: 'Stasiun',
    group: 'Fasilitas Publik',
    description: 'Stasiun kereta dan transportasi',
    color: '#1D4ED8',
    darkColor: '#1E3A8A',
    lightBg: '#E8EEFC',
    glyph: '<rect x="8" y="6.5" width="8" height="9" rx="2" /><path d="M8 11.5h8M9.5 15.5l-1.5 2.5M14.5 15.5l1.5 2.5" />',
    keywords: ['stasiun', 'kereta', 'bandara', 'airport', 'transportasi', 'parkir'],
  },
  {
    key: 'kantor-publik',
    label: 'Kantor Publik',
    group: 'Fasilitas Publik',
    description: 'Kantor pemerintahan dan pelayanan',
    color: '#16A34A',
    darkColor: '#166534',
    lightBg: '#E8F7EE',
    glyph: '<path d="M6.5 17h11M8 17v-5M12 17v-5M16 17v-5M6 12l6-4.5 6 4.5H6Z" />',
    keywords: ['kantor', 'pemkab', 'bupati', 'dinas', 'balai desa', 'kecamatan', 'kelurahan', 'polres', 'polsek', 'kpu', 'pelayanan publik', 'bank', 'pos'],
  },
  {
    key: 'tempat-ibadah',
    label: 'Tempat Ibadah',
    group: 'Fasilitas Publik',
    description: 'Masjid, gereja, pura dan tempat ibadah',
    color: '#9333EA',
    darkColor: '#6B21A8',
    lightBg: '#F4ECFE',
    glyph: '<path d="M12 6.5v2M10 9.5 12 8l2 1.5M7.5 17v-4.5l4.5-3 4.5 3V17h-9ZM11 17v-2.5h2V17" />',
    keywords: ['masjid', 'mushola', 'gereja', 'pura', 'vihara', 'klenteng', 'ibadah', 'baitul'],
  },

  // LANDMARK & RUANG PUBLIK (5)
  {
    key: 'taman-kota',
    label: 'Taman Kota',
    group: 'Landmark & Ruang Publik',
    description: 'Taman kota dan ruang terbuka',
    color: '#22C55E',
    darkColor: '#15803D',
    lightBg: '#E9FBF0',
    glyph: '<circle cx="12" cy="10" r="3.5" /><path d="M12 13.5V17.5M9.5 17.5h5" />',
    keywords: ['taman kota', 'taman', 'rth', 'ruang terbuka', 'hutan kota', 'gazebo', 'jogging'],
  },
  {
    key: 'monumen',
    label: 'Monumen',
    group: 'Landmark & Ruang Publik',
    description: 'Monumen dan tugu bersejarah',
    color: '#F97316',
    darkColor: '#C2410C',
    lightBg: '#FFF1E8',
    glyph: '<path d="M10.5 17h3M11 17l.6-8.5.4-1.5.4 1.5.6 8.5M9 17h6" />',
    keywords: ['monumen', 'tugu', 'patung', 'bundaran', 'simbol', 'gapura'],
  },
  {
    key: 'museum',
    label: 'Museum',
    group: 'Landmark & Ruang Publik',
    description: 'Museum dan galeri',
    color: '#3B82F6',
    darkColor: '#1D4ED8',
    lightBg: '#EBF3FE',
    glyph: '<rect x="7" y="7.5" width="10" height="9" rx="1.2" /><path d="M7 14l3-3 2 2 2-2.5 3 3.5" /><circle cx="10" cy="10.2" r="1" />',
    keywords: ['museum', 'galeri', 'pameran', 'art', 'museum kartini'],
  },
  {
    key: 'landmark',
    label: 'Landmark',
    group: 'Landmark & Ruang Publik',
    description: 'Bangunan ikonik dan penanda wilayah',
    color: '#EAB308',
    darkColor: '#A16207',
    lightBg: '#FEF9E3',
    glyph: '<path d="m12 6.8 1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 6.8Z" />',
    keywords: ['landmark', 'ikon', 'ikonik', 'pendopo', 'keraton', 'stadion', 'gor'],
  },
  {
    key: 'alun-alun',
    label: 'Alun-Alun',
    group: 'Landmark & Ruang Publik',
    description: 'Alun-alun dan lapangan publik',
    color: '#65A30D',
    darkColor: '#3F6212',
    lightBg: '#F1F8E6',
    glyph: '<path d="M6.5 11.5h11M7.5 14h9M8.5 11.5v5M15.5 11.5v5M7.5 9.5h9" />',
    keywords: ['alun-alun', 'alun alun', 'lapangan', 'plaza', 'ruang publik', 'bundaran'],
  },

  // AKOMODASI (1)
  {
    key: 'akomodasi',
    label: 'Akomodasi',
    group: 'Akomodasi',
    description: 'Hotel, villa, dan penginapan',
    color: '#8B5CF6',
    darkColor: '#6D28D9',
    lightBg: '#F3EEFF',
    glyph: '<path d="M7 13.5 8.5 9h7l1.5 4.5M6.5 13.5h11v3h-11v-3ZM8.5 16.5v1M15.5 16.5v1" /><circle cx="9.2" cy="15" r=".6" /><circle cx="14.8" cy="15" r=".6" />',
    keywords: ['hotel', 'villa', 'vila', 'homestay', 'guest house', 'guesthouse', 'penginapan', 'resort', 'losmen', 'cottage', 'inn'],
  },
];

const BY_KEY = new Map<string, MarkerIconDef>(MARKER_CATALOG.map((item) => [item.key, item]));

export const AVAILABLE_MARKER_ASSETS = new Set<string>(MARKER_CATALOG.map((item) => item.key));

/**
 * Mengembalikan URL aset PNG resmi hasil ekstraksi dari file ikon pengguna.
 * Mengembalikan null bila kategori/ikon belum memiliki file aset resmi.
 */
export function getMarkerAssetUrl(key?: string | null): string | null {
  if (!key) return null;
  const norm = key.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-');
  return AVAILABLE_MARKER_ASSETS.has(norm) ? `/assets/markers/${norm}.png` : null;
}

export function hasMarkerAsset(key?: string | null): boolean {
  return getMarkerAssetUrl(key) !== null;
}

export function getMarkerDef(keyOrCategory?: string | null): MarkerIconDef {
  if (!keyOrCategory) return BY_KEY.get('landmark')!;
  const norm = keyOrCategory.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-');
  const direct = BY_KEY.get(norm);
  if (direct) return direct;
  return BY_KEY.get(inferMarkerIconFromText(keyOrCategory)) ?? BY_KEY.get('landmark')!;
}

/**
 * Deteksi ikon otomatis cerdas berdasarkan nama lokasi, kategori, deskripsi, atau kolom icon CSV eksplisit.
 */
export function inferMarkerIconFromText(
  name: string,
  category = '',
  description = '',
  explicitIcon = '',
): string {
  const cleanExplicit = explicitIcon.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-');
  if (cleanExplicit && BY_KEY.has(cleanExplicit)) return cleanExplicit;

  const nameLower = name.toLowerCase();
  const catLower = category.toLowerCase();
  const descLower = description.toLowerCase();
  const combined = `${nameLower} ${catLower} ${descLower}`;

  // Prioritize specific icons over broad umbrella keywords ('kuliner', 'wisata')
  const umbrellaKeys = new Set(['kuliner']);
  let bestKey = '';
  let bestScore = 0;

  for (const item of MARKER_CATALOG) {
    let score = 0;
    for (const kw of item.keywords) {
      if (combined.includes(kw)) {
        const isGeneric =
          (item.key === 'kuliner' && (kw === 'kuliner' || kw === 'makan' || kw === 'makanan' || kw === 'food')) ||
          (item.key === 'wisata-alam' && kw === 'wisata');
        const nameBonus = nameLower.includes(kw) ? 10 : 0;
        const catBonus = catLower.includes(kw) ? 3 : 0;
        const descBonus = descLower.includes(kw) ? 4 : 0;
        const raw = kw.length + nameBonus + catBonus + descBonus;
        const weight = isGeneric ? Math.max(1, raw - 8) : raw + (umbrellaKeys.has(item.key) ? 0 : 2);
        if (weight > score) score = weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestKey = item.key;
    }
  }

  return bestKey || 'kuliner';
}

/**
 * Menghasilkan markup SVG ikon pin 3D glossy teardrop modern (aman tanpa teks user).
 */
export function buildGlossyPinSvg(
  def: MarkerIconDef,
  options?: { size?: number; overrideColor?: string; gradId?: string },
): string {
  const size = options?.size ?? 38;
  const height = Math.round(size * 1.24);
  const topColor = options?.overrideColor && /^#[0-9a-fA-F]{6}$/.test(options.overrideColor)
    ? options.overrideColor
    : def.color;
  const botColor = options?.overrideColor && /^#[0-9a-fA-F]{6}$/.test(options.overrideColor)
    ? options.overrideColor
    : def.darkColor;
  const gid = options?.gradId || `pin-${def.key}-${size}`;

  return `<svg width="${size}" height="${height}" viewBox="0 0 40 50" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="10" y1="2" x2="30" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${topColor}" />
        <stop offset="100%" stop-color="${botColor}" />
      </linearGradient>
      <radialGradient id="${gid}-glow" cx="35%" cy="22%" r="55%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.55" />
        <stop offset="65%" stop-color="#FFFFFF" stop-opacity="0.06" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </radialGradient>
      <filter id="${gid}-sh" x="-20%" y="-10%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#163A5F" flood-opacity="0.28"/>
      </filter>
    </defs>
    <g filter="url(#${gid}-sh)">
      <path d="M20 2C10.611 2 3 9.611 3 19C3 30.8 18.2 46.2 19.2 47.2C19.64 47.64 20.36 47.64 20.8 47.2C21.8 46.2 37 30.8 37 19C37 9.611 29.389 2 20 2Z" fill="url(#${gid})" stroke="#FFFFFF" stroke-width="2"/>
      <path d="M20 3.5C11.44 3.5 4.5 10.44 4.5 19C4.5 29.6 18 43.4 20 45.4C22 43.4 35.5 29.6 35.5 19C35.5 10.44 28.56 3.5 20 3.5Z" fill="url(#${gid}-glow)"/>
    </g>
    <g transform="translate(8, 6.5)" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">
      ${def.glyph}
    </g>
  </svg>`;
}
