-- SIG JEPARA — Migrasi Multi-Kategori, Favorit, Rating & Ulasan (Supabase PostgreSQL + PostGIS)
-- Aman dijalankan di atas skema 001_initial_schema.sql tanpa menghapus data kuliner lama.

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS icon VARCHAR(40) NOT NULL DEFAULT 'map-pin';

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS region VARCHAR(80) NOT NULL DEFAULT 'Kecamatan Jepara',
  ADD COLUMN IF NOT EXISTS website TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3,2) CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  ADD COLUMN IF NOT EXISTS rating_count INTEGER NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.location_candidates
  ADD COLUMN IF NOT EXISTS region VARCHAR(80) NOT NULL DEFAULT 'Kecamatan Jepara';

-- Tabel Lokasi Favorit Pengguna
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, location_id)
);

-- Tabel Rating & Ulasan Pengguna (dengan moderasi admin)
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('approved', 'pending', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_locations_region ON public.locations(region);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON public.favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_location ON public.reviews(location_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "favorites_owner_all" ON public.favorites
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reviews_public_approved" ON public.reviews
  FOR SELECT USING (status = 'approved' OR auth.uid() = user_id OR public.is_admin());
CREATE POLICY "reviews_user_insert" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'pending');
CREATE POLICY "reviews_admin_moderate" ON public.reviews
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "reviews_owner_or_admin_delete" ON public.reviews
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin());

-- Seed 8 Kategori Utama SIG Jepara
INSERT INTO public.categories (name, slug, icon, description, color) VALUES
  ('Kuliner', 'kuliner', 'utensils', 'Restoran, rumah makan, warung makan, cafe, bakery, dan pusat kuliner.', '#E67E22'),
  ('Wisata', 'wisata', 'mountain', 'Wisata alam, sejarah, budaya, religi, keluarga, dan edukasi.', '#239B75'),
  ('Pantai & Alam', 'pantai-alam', 'waves', 'Pantai pesisir, pulau, air terjun, hutan wisata, dan konservasi.', '#1E88E5'),
  ('Hiburan & Rekreasi', 'hiburan-rekreasi', 'ticket', 'Taman rekreasi, kolam renang, wahana bermain, dan olahraga.', '#0D9488'),
  ('Fasilitas Publik', 'fasilitas-publik', 'building-2', 'Rumah sakit, sekolah, kampus, terminal, dan layanan publik.', '#3978B8'),
  ('Landmark & Ruang Publik', 'landmark-ruang-publik', 'landmark', 'Alun-alun, monumen, taman kota, museum, dan gedung budaya.', '#7C3AED'),
  ('Akomodasi', 'akomodasi', 'hotel', 'Hotel, penginapan, homestay, villa, dan guest house.', '#DB2777'),
  ('Lainnya', 'lainnya', 'compass', 'Kategori tambahan yang dikelola secara dinamis oleh administrator.', '#64748B')
ON CONFLICT (slug) DO UPDATE SET
  icon = EXCLUDED.icon,
  color = EXCLUDED.color;
