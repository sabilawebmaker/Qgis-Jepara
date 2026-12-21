# SIG Jepara — Sistem Informasi Geografis Kabupaten Jepara

> *"Temukan Tempat, Jelajahi Jepara."*

Platform Web GIS multi-kategori modern untuk menemukan dan memetakan destinasi wisata, pantai & alam, kuliner, hiburan & rekreasi, fasilitas publik, landmark & ruang publik, serta akomodasi di seluruh wilayah Kabupaten Jepara, Jawa Tengah.

## Fitur Utama

- **Beranda Modern & Peta Discovery Tersemat**: Hero pesisir Jepara dengan pencarian autocomplete lintas kategori/lokasi/kandidat, 4 kartu statistik langsung, peta discovery terpisah (daftar di kiri + peta CARTO Voyager berwarna di kanan + legenda mengambang), grid 8 kategori, dan lokasi terbaru.
- **Peta Interaktif (`/peta`)**: Peta dasar **CARTO Voyager** (dengan opsi toggle ke OpenStreetMap), marker berlabel nama tempat `[Ikon] Nama Tempat`, pengelompokan otomatis (*clustering*) berdasarkan level zoom, penghindaran tumpang tindih label, filter wilayah kecamatan & rating, tombol lokasi pengguna, petunjuk arah, serta **pengalaman mobile bottom-sheet**.
- **Halaman Detail (`/tempat/:slug`)**: Informasi lengkap lokasi, foto/fallback ikon kategori, mini peta, koordinat WGS84 (`EPSG:4326`), tombol petunjuk arah, simpan favorit, serta ulasan dan rating pengguna dengan antrean moderasi administrator.
- **Profil & Favorit (`/profil`)**: Pengguna terdaftar dapat memperbarui nama tampilan dan mengelola daftar tempat favorit.
- **Dashboard Administrator (`/admin`)**: Ringkasan 6 KPI + 2 grafik sebaran (per kategori & per kecamatan), manajemen data lokasi & kandidat (impor/ekspor CSV), **Location Picker Map** dengan ikon & warna marker yang otomatis sinkron dengan kategori, manajemen kategori dinamis dengan pemilihan ikon Lucide, moderasi ulasan (`/admin/ulasan`), daftar pengguna (`/admin/pengguna`), serta pengaturan sistem.

## Integritas Data

- Seluruh koordinat menggunakan standar **WGS84 (EPSG:4326)**.
- Aplikasi tidak menggunakan koordinat fiktif ataupun rating palsu. 23 kandidat lokasi awal (8 destinasi utama Jepara + 15 kandidat kuliner sebelumnya) disimpan pada antrean `candidates` hingga titiknya diverifikasi langsung oleh administrator melalui peta.

## Migrasi Database

- **Live Runtime**: Firebase Firestore, Firebase Authentication, dan Firebase Storage dengan `firestore.rules` RBAC.
- **Skema SQL Referensi (Supabase / PostgreSQL)**:
  - `supabase/migrations/001_initial_schema.sql`
  - `supabase/migrations/002_sig_jepara_multicategory.sql`
