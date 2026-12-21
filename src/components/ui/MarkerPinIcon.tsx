import { getMarkerAssetUrl, getMarkerDef } from '../../lib/marker-catalog';

interface MarkerPinIconProps {
  iconKey?: string;
  color?: string;
  size?: number;
  className?: string;
}

/**
 * Merender ikon marker PNG resmi hasil ekstraksi langsung dari aset pengguna.
 * Bila ikon belum tersedia, menampilkan penanda netral tanpa membuat ikon pengganti.
 */
export function MarkerPinIcon({ iconKey, size = 28, className = '' }: MarkerPinIconProps) {
  const assetUrl = getMarkerAssetUrl(iconKey);
  const def = iconKey ? getMarkerDef(iconKey) : null;

  if (!assetUrl) {
    return (
      <span
        title="Aset ikon belum tersedia"
        aria-label="Aset ikon belum tersedia"
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-[#94A3B8] bg-[#F1F5F9] text-[10px] font-bold text-[#64748B] ${className}`}
      >
        ?
      </span>
    );
  }

  return (
    <img
      src={assetUrl}
      alt={def?.label || iconKey || 'Ikon lokasi'}
      width={size}
      height={size}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={`shrink-0 select-none object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
