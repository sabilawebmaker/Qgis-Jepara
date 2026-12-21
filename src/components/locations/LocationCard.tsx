import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Star } from 'lucide-react';
import type { Category, PlaceLocation } from '../../types/gis';
import { formatDistanceKm, formatRatingText } from '../../utils/gis';
import { getCategoryIconComponent } from '../../utils/marker-icons';
import { LocationImage } from '../ui/LocationImage';

interface LocationCardProps {
  location: PlaceLocation;
  category?: Category;
  distanceKm?: number | null;
}

export function LocationCard({ location, category, distanceKm }: LocationCardProps) {
  const Icon = getCategoryIconComponent(category?.icon);
  const color = category?.color || '#3978B8';
  const hasRating = location.rating !== null && location.rating > 0;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white transition-all hover:border-[#3978B8]/40 hover:shadow-md">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAF3FB]">
        <LocationImage
          src={location.imageUrl}
          alt={location.name}
          category={category?.name || location.categoryName}
          categoryIcon={category?.icon}
          categoryColor={color}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span
            className="inline-flex items-center gap-1.5 font-semibold"
            style={{ color }}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{location.categoryName}</span>
          </span>
          {distanceKm !== null && distanceKm !== undefined && (
            <span className="shrink-0 font-mono text-[11px] font-medium text-[#8492A6]">
              {formatDistanceKm(distanceKm)}
            </span>
          )}
        </div>

        <h3 className="mt-1.5 line-clamp-1 text-[15px] font-bold text-[#172B40]">
          {location.name}
        </h3>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
          <Star
            className={`h-3.5 w-3.5 shrink-0 ${
              hasRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
            }`}
          />
          <span className={hasRating ? 'font-semibold text-[#172B40]' : 'text-[#8492A6]'}>
            {formatRatingText(location.rating, location.ratingCount)}
          </span>
        </div>

        <p className="mt-2 line-clamp-2 flex items-start gap-1.5 text-xs leading-relaxed text-[#52657A]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8492A6]" />
          <span>{location.address || location.region || 'Kabupaten Jepara'}</span>
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3.5">
          <Link
            to={`/tempat/${encodeURIComponent(location.slug)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#163A5F] hover:text-[#3978B8]"
          >
            Lihat Detail
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to={`/peta?focus=${encodeURIComponent(location.id)}`}
            className="text-xs font-medium text-[#3978B8] hover:underline"
          >
            Lihat di Peta
          </Link>
        </div>
      </div>
    </article>
  );
}
