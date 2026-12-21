-- SIG Kuliner Jepara — SQL Migration PostgreSQL + PostGIS + Row Level Security (Supabase)
-- Sistem koordinat: WGS84 (EPSG:4326)

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Tabel Kategori Kuliner
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(60) NOT NULL,
  slug VARCHAR(80) UNIQUE NOT NULL,
  description TEXT DEFAULT '',
  color VARCHAR(7) DEFAULT '#163A5F',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Profil Pengguna & Peran (RBAC)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(120),
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Lokasi Kuliner (Koordinat WGS84 Wajib Tervalidasi)
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) UNIQUE NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  address TEXT DEFAULT '',
  description TEXT DEFAULT '',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  geom GEOGRAPHY(POINT, 4326),
  phone VARCHAR(40) DEFAULT '',
  opening_hours TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Kandidat Belum Dipetakan (Tanpa Koordinat Palsu)
CREATE TABLE IF NOT EXISTS public.location_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  suggested_category VARCHAR(60) DEFAULT 'Lainnya',
  notes TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'unmapped' CHECK (status IN ('unmapped', 'mapped')),
  mapped_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks Performa & Geospasial
CREATE INDEX IF NOT EXISTS idx_locations_category ON public.locations(category_id);
CREATE INDEX IF NOT EXISTS idx_locations_published ON public.locations(is_published);
CREATE INDEX IF NOT EXISTS idx_locations_geom ON public.locations USING GIST(geom);

-- Trigger sinkronisasi otomatis kolom geom (EPSG:4326) & updated_at
CREATE OR REPLACE FUNCTION public.sync_location_geom()
RETURNS TRIGGER AS $$
BEGIN
  NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_location_geom ON public.locations;
CREATE TRIGGER trg_sync_location_geom
BEFORE INSERT OR UPDATE ON public.locations
FOR EACH ROW EXECUTE FUNCTION public.sync_location_geom();

-- Helper Pemeriksaan Admin pada RLS
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Aktifkan Row Level Security (RLS)
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_candidates ENABLE ROW LEVEL SECURITY;

-- Kebijakan Kategori
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (TRUE);
CREATE POLICY "categories_admin_write" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Kebijakan Lokasi
CREATE POLICY "locations_public_read_published" ON public.locations
  FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "locations_admin_write" ON public.locations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Kebijakan Kandidat
CREATE POLICY "candidates_public_read" ON public.location_candidates
  FOR SELECT USING (TRUE);
CREATE POLICY "candidates_admin_write" ON public.location_candidates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Kebijakan Profil
CREATE POLICY "profiles_owner_read" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "profiles_admin_manage" ON public.profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Storage bucket untuk foto lokasi (jalankan melalui Dashboard Supabase bila diperlukan)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('location-images', 'location-images', TRUE)
-- ON CONFLICT (id) DO NOTHING;
