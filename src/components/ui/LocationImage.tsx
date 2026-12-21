import { useState } from 'react';
import { getCategoryFallbackImage } from '../../lib/constants';
import { isSafeImageUrl } from '../../utils/gis';
import { getCategoryIconComponent } from '../../utils/marker-icons';

interface LocationImageProps {
  src?: string;
  alt: string;
  category?: string;
  categoryIcon?: string;
  categoryColor?: string;
  className?: string;
}

export function LocationImage({
  src,
  alt,
  category,
  categoryIcon,
  categoryColor = '#3978B8',
  className = '',
}: LocationImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = src && isSafeImageUrl(src) ? src.trim() : '';
  const fallbackPhoto = getCategoryFallbackImage(category);
  const effectiveSrc = !failed && safeSrc ? safeSrc : !failed && fallbackPhoto ? fallbackPhoto : '';

  if (!effectiveSrc) {
    const Icon = getCategoryIconComponent(categoryIcon || category);
    return (
      <div
        className={`flex flex-col items-center justify-center px-1.5 text-center ${className}`}
        style={{
          background: `linear-gradient(135deg, ${categoryColor}18 0%, #EAF3FB 100%)`,
          color: categoryColor,
        }}
        role="img"
        aria-label={alt}
      >
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
          style={{ backgroundColor: categoryColor }}
        >
          <Icon className="h-4 w-4" />
        </div>
        <span className="mt-1.5 line-clamp-1 max-w-full text-[9.5px] font-semibold leading-tight text-[#163A5F]/80">
          {category || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
