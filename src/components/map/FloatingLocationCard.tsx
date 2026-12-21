import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Navigation, Star, X } from 'lucide-react';
import { LocationImage } from '../ui/LocationImage';
import { MarkerPinIcon } from '../ui/MarkerPinIcon';
import { getMarkerDef, inferMarkerIconFromText } from '../../lib/marker-catalog';
import { formatRatingText } from '../../utils/gis';
import type { Category, PlaceLocation } from '../../types/gis';

interface FloatingLocationCardProps {
  location: PlaceLocation;
  category?: Category;
  isFavorite?: boolean;
  savingFavorite?: boolean;
  routeActive?: boolean;
  onClose: () => void;
  onPickRoute: (location: PlaceLocation) => void;
  onToggleFavorite: (location: PlaceLocation) => void;
  className?: string;
}

/**
 * Floating Location Detail Card overlay modern di atas peta:
 * - Satu kartu aktif pada satu waktu (berubah sesuai marker yang diklik).
 * - Menampilkan foto asli database (atau placeholder rapi), nama, ikon kategori resmi,
 *   rating/ulasan bila ada, dan alamat.
 * - Aksi: Pilih Rute (navy primer), Detail →, dan Favorit (♡).
 */
export function FloatingLocationCard({
  location,
  category,
  isFavorite = false,
  savingFavorite = false,
  routeActive = false,
  onClose,
  onPickRoute,
  onToggleFavorite,
  className = '',
}: FloatingLocationCardProps) {
  const iconKey =
    location.markerIcon ||
    inferMarkerIconFromText(location.name, location.categoryName, location.description);
  const markerDef = getMarkerDef(iconKey);
  const accentColor = category?.color || markerDef.color || '#3978B8';
  const hasRating = location.rating !== null && location.rating > 0;
  const addressLabel =
    location.address || location.region || markerDef.description || 'Kabupaten Jepara';

  return (
    <div
      role="dialog"
      aria-label={`Detail singkat ${location.name}`}
      className={`pointer-events-auto relative overflow-hidden rounded-[22px] border border-[#DCE5EF] bg-white/98 p-3.5 shadow-[0_18px_44px_-14px_rgba(22,58,95,0.36)] backdrop-blur-md transition-all sm:p-4 ${className}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup detail lokasi"
        className="absolute right-2.5 top-2.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F1F5F9]/90 text-[#64748B] transition-colors hover:bg-[#E2E8F0] hover:text-[#163A5F]"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#EAF3FB] sm:h-[88px] sm:w-[88px]">
          <LocationImage
            src={location.imageUrl}
            alt={location.name}
            category={category?.name || location.categoryName}
            categoryIcon={category?.icon}
            categoryColor={accentColor}
            className="h-full w-full"
          />
        </div>

        <div className="min-w-0 flex-1 pr-6">
          <h2 className="line-clamp-1 text-[15px] font-bold leading-snug text-[#163A5F]">
            {location.name}
          </h2>

          <div className="mt-1 flex items-center gap-1.5">
            <MarkerPinIcon iconKey={iconKey} size={18} />
            <span
              className="inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-semibold leading-none"
              style={{
                backgroundColor: `${accentColor}16`,
                color: accentColor,
              }}
            >
              {category?.name || markerDef.label || location.categoryName}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-1 text-[11.5px]">
            <Star
              className={`h-3.5 w-3.5 shrink-0 ${
                hasRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
              }`}
            />
            <span className={hasRating ? 'font-semibold text-[#172B40]' : 'text-[#8492A6]'}>
              {formatRatingText(location.rating, location.ratingCount)}
            </span>
          </div>

          <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[#52657A]">
            {addressLabel}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPickRoute(location)}
          className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
            routeActive
              ? 'bg-[#2563EB] text-white shadow-sm hover:bg-[#1D4ED8]'
              : 'bg-[#163A5F] text-white shadow-sm hover:bg-[#102c48]'
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          {routeActive ? 'Rute Aktif' : 'Pilih Rute'}
        </button>

        <Link
          to={`/tempat/${encodeURIComponent(location.slug)}`}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full border border-[#DCE5EF] bg-white px-3.5 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#EAF3FB]"
        >
          Detail
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>

        <button
          type="button"
          disabled={savingFavorite}
          onClick={() => onToggleFavorite(location)}
          title={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          aria-pressed={isFavorite}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60 ${
            isFavorite
              ? 'border-[#DC5555]/35 bg-[#DC5555]/10 text-[#DC5555]'
              : 'border-[#DCE5EF] bg-white text-[#52657A] hover:border-[#DC5555]/30 hover:text-[#DC5555]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
}
