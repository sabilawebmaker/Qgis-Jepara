-- Seed Kategori Awal SIG Kuliner Jepara
INSERT INTO public.categories (name, slug, description, color) VALUES
  ('Restoran', 'restoran', 'Restoran keluarga, sajian laut, dan tempat makan berkapasitas besar.', '#163A5F'),
  ('Rumah Makan', 'rumah-makan', 'Rumah makan hidangan Nusantara, Jawa Tengah, dan prasmanan harian.', '#239B75'),
  ('Cafe', 'cafe', 'Kedai kopi modern, eatery, dan ruang bersantai dengan sajian minuman.', '#3978B8'),
  ('Warung Makan', 'warung-makan', 'Warung makan lokal khas Jepara dan kuliner pesisir sehari-hari.', '#C77D1F'),
  ('Bakery', 'bakery', 'Toko roti, kue ulang tahun, pastry, dan oleh-oleh panggang.', '#A94F6D'),
  ('Food Court', 'food-court', 'Sentra kuliner terpadu dengan berbagai pilihan gerai makanan.', '#5C6F84'),
  ('Lainnya', 'lainnya', 'Kategori usaha kuliner lain di wilayah Kecamatan Jepara.', '#8492A6')
ON CONFLICT (slug) DO NOTHING;

-- Seed 15 Kandidat Penelitian Awal TANPA koordinat palsu (wajib diverifikasi di peta oleh admin)
INSERT INTO public.location_candidates (name, suggested_category, notes) VALUES
  ('Maribu Resto', 'Restoran', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Yam Yam Resto', 'Restoran', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Wizzmie Jepara', 'Restoran', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('PURIMAS 3 JEPARA CAKE & BAKERY', 'Bakery', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Teman Menepi Coffee & Memories', 'Cafe', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Atmosfera Coffee and Eatery', 'Cafe', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('MONOKOPI', 'Cafe', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Rengkot Buyut Restoran', 'Restoran', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Gongsokopi', 'Cafe', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('SCJ Sentra Kuliner Jepara', 'Food Court', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Rumah Makan H. Ismun 6', 'Rumah Makan', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Ikan Bakar Sari Gendis', 'Warung Makan', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('RM Sari Rasa', 'Rumah Makan', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Warung Makan Khas Karimun', 'Warung Makan', 'Kandidat observasi awal — verifikasi titik melalui peta.'),
  ('Anak Panah Kopi Jepara', 'Cafe', 'Kandidat observasi awal — verifikasi titik melalui peta.');
