import { Link } from 'react-router-dom';

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E7ECF2] bg-white">
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-4 py-12 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <Link to="/" className="inline-flex items-center transition-opacity hover:opacity-90">
            <img
              src="/assets/sig-jepara-logo.png"
              alt="SIG Jepara"
              className="h-11 w-auto object-contain"
            />
          </Link>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#52657A]">
            Temukan Tempat, Jelajahi Jepara. Platform pemetaan digital interaktif untuk destinasi wisata, pantai, kuliner, fasilitas publik, landmark, dan akomodasi berbasis koordinat WGS84 (EPSG:4326).
          </p>
        </div>

        <div className="md:col-span-3">
          <p className="text-xs font-semibold text-[#163A5F]">Navigasi</p>
          <nav aria-label="Tautan navigasi footer" className="mt-3 flex flex-col gap-2 text-xs text-[#52657A]">
            <Link to="/" className="hover:text-[#163A5F]">Beranda</Link>
            <Link to="/peta" className="hover:text-[#163A5F]">Jelajahi Peta</Link>
            <Link to="/kuliner" className="hover:text-[#163A5F]">Semua Tempat</Link>
            <Link to="/tentang" className="hover:text-[#163A5F]">Tentang Sistem</Link>
          </nav>
        </div>

        <div className="md:col-span-4">
          <p className="text-xs font-semibold text-[#163A5F]">Informasi & Pengembang</p>
          <p className="mt-3 text-xs leading-relaxed text-[#52657A]">
            Wilayah pemetaan: Kabupaten Jepara, Provinsi Jawa Tengah.
          </p>
          <p className="mt-1.5 text-xs text-[#8492A6]">
            Data koordinat diverifikasi administrator secara langsung pada peta.
          </p>
          <p className="mt-4 text-[11px] text-[#8492A6]">
            &copy; {new Date().getFullYear()} SIG Jepara. Hak cipta dilindungi.
          </p>
        </div>
      </div>
    </footer>
  );
}
