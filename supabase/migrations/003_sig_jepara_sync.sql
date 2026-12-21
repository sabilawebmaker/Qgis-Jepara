-- SIG JEPARA — Migrasi 003: Sinkronisasi Penuh dengan Fitur Terbaru
-- Menambahkan marker custom, manajemen pengguna (role, status sementara/permanen, metode login, foto profil),
-- pengaturan aplikasi, serta log aktivitas administrator.
-- Aman dijalankan di atas 001_initial_schema.sql dan 002_sig_jepara_multicategory.sql.
-- CATATAN KEAMANAN: Tidak menyimpan kata sandi di tabel database (dikelola sepenuhnya oleh Supabase Auth).

-- 1. Kolom Marker Custom pada Lokasi
ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS marker_icon VARCHAR(40) DEFAULT '',
  ADD COLUMN IF NOT EXISTS marker_color VARCHAR(7) DEFAULT '';

-- 2. Kolom Lengkap Manajemen Pengguna pada Profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email VARCHAR(160) DEFAULT '',
  ADD COLUMN IF NOT EXISTS photo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS provider VARCHAR(20) NOT NULL DEFAULT 'unknown'
    CHECK (provider IN ('google', 'password', 'both', 'unknown')),
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'banned')),
  ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(300) DEFAULT '',
  ADD COLUMN IF NOT EXISTS suspended_until VARCHAR(40) DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 3. Tabel Pengaturan Aplikasi
CREATE TABLE IF NOT EXISTS public.app_settings (
  id VARCHAR(40) PRIMARY KEY DEFAULT 'app',
  region_name VARCHAR(120) NOT NULL DEFAULT 'Kabupaten Jepara, Jawa Tengah',
  default_latitude DOUBLE PRECISION NOT NULL DEFAULT -6.5888,
  default_longitude DOUBLE PRECISION NOT NULL DEFAULT 110.6715,
  default_zoom DOUBLE PRECISION NOT NULL DEFAULT 13,
  research_note TEXT DEFAULT '',
  developer_name VARCHAR(120) DEFAULT 'Tim Pengembang SIG Jepara',
  institution VARCHAR(160) DEFAULT 'Pengembangan Web GIS & Basis Data Spasial',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id) VALUES ('app')
ON CONFLICT (id) DO NOTHING;

-- 4. Tabel Log Aktivitas Administrator
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action VARCHAR(30) NOT NULL
    CHECK (action IN ('create', 'update', 'delete', 'import', 'verify', 'seed', 'moderate')),
  entity_type VARCHAR(30) NOT NULL
    CHECK (entity_type IN ('location', 'category', 'candidate', 'settings', 'review', 'user')),
  entity_name VARCHAR(160) NOT NULL,
  actor_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name VARCHAR(120) NOT NULL,
  summary VARCHAR(300) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Perbarui helper is_admin() agar akun suspended/banned otomatis kehilangan akses admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND status = 'active'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper status aktif pengguna
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND status = 'active'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Trigger otomatis membuat profil saat user baru mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
DECLARE
  detected_provider TEXT;
BEGIN
  detected_provider := COALESCE(NEW.raw_app_meta_data->>'provider', 'unknown');
  IF detected_provider NOT IN ('google', 'password', 'both') THEN
    detected_provider := CASE WHEN detected_provider = 'email' THEN 'password' ELSE 'unknown' END;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, photo_url, provider, email_verified, role, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    detected_provider,
    (NEW.email_confirmed_at IS NOT NULL),
    CASE WHEN NEW.email = 'masgtc28@gmail.com' THEN 'admin' ELSE 'user' END,
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 6. Indeks Performa
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);

-- 7. Row Level Security (RLS)
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "settings_public_read" ON public.app_settings;
CREATE POLICY "settings_public_read" ON public.app_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "settings_admin_write" ON public.app_settings;
CREATE POLICY "settings_admin_write" ON public.app_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "logs_admin_read" ON public.activity_logs;
CREATE POLICY "logs_admin_read" ON public.activity_logs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "logs_admin_insert" ON public.activity_logs;
CREATE POLICY "logs_admin_insert" ON public.activity_logs
  FOR INSERT WITH CHECK (public.is_admin() AND actor_uid = auth.uid());

-- Pemilik boleh update nama/foto profil sendiri (tidak boleh mengubah role atau status sendiri)
DROP POLICY IF EXISTS "profiles_owner_update" ON public.profiles;
CREATE POLICY "profiles_owner_update" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Blokir favorit & ulasan baru jika akun sedang dinonaktifkan sementara/permanen
DROP POLICY IF EXISTS "favorites_owner_all" ON public.favorites;
CREATE POLICY "favorites_owner_all" ON public.favorites
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS "reviews_user_insert" ON public.reviews;
CREATE POLICY "reviews_user_insert" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'pending' AND public.is_active_user());

-- Catatan Storage Buckets (jalankan manual di Dashboard Supabase -> Storage jika belum ada):
-- 1. Bucket publik "location-images" untuk foto tempat wisata/kuliner.
-- 2. Bucket publik "avatars" untuk foto profil pengguna (maks 2 MB, JPG/PNG/WebP).
