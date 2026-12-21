import { Link } from 'react-router-dom';
import { Compass, Database, MapPin, ShieldCheck } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#E7ECF2] bg-white p-7 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#EAF3FB] px-3.5 py-1.5 text-xs font-semibold text-[#163A5F]">
          <Compass className="h-3.5 w-3.5" />
          SIG Jepara
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#163A5F]">
          Tentang Sistem Informasi Geografis Kabupaten Jepara
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#52657A] sm:text-[15px]">
          <strong>SIG Jepara</strong> (&ldquo;Temukan Tempat, Jelajahi Jepara.&rdquo;) adalah
          platform Web GIS multi-kategori yang menyajikan persebaran destinasi wisata, pantai &amp;
          alam, kuliner, hiburan &amp; rekreasi, fasilitas publik, landmark &amp; ruang publik,
          serta akomodasi di seluruh wilayah Kabupaten Jepara, Jawa Tengah.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-5">
            <MapPin className="h-5 w-5 text-[#3978B8]" />
            <h2 className="mt-3 text-sm font-bold text-[#163A5F]">Standar WGS84</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52657A]">
              Seluruh titik lokasi menggunakan sistem referensi koordinat geografis WGS84
              (EPSG:4326) di atas peta dasar OpenStreetMap dan Esri World Street Map.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-5">
            <ShieldCheck className="h-5 w-5 text-[#239B75]" />
            <h2 className="mt-3 text-sm font-bold text-[#163A5F]">Data Terverifikasi</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52657A]">
              Koordinat tidak pernah diisi secara fiktif. Setiap titik hanya dipublikasikan ke peta
              setelah dipilih dan diverifikasi langsung oleh administrator.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-5">
            <Database className="h-5 w-5 text-[#163A5F]" />
            <h2 className="mt-3 text-sm font-bold text-[#163A5F]">Rating Transparan</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52657A]">
              Ulasan pengguna dimoderasi administrator sebelum ditampilkan. Lokasi tanpa data rating
              menampilkan keterangan &ldquo;Belum ada rating&rdquo;.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/peta"
            className="rounded-full bg-[#163A5F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48]"
          >
            Jelajahi Peta Interaktif
          </Link>
          <Link
            to="/kuliner"
            className="rounded-full border border-[#E7ECF2] bg-white px-5 py-2.5 text-xs font-semibold text-[#163A5F] hover:bg-[#EAF3FB]"
          >
            Lihat Semua Tempat
          </Link>
        </div>
      </div>
    </div>
  );
}
