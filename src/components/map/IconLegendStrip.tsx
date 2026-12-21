import { useRef } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { MARKER_CATALOG } from '../../lib/marker-catalog';
import { MarkerPinIcon } from '../ui/MarkerPinIcon';

interface IconLegendStripProps {
  /** Daftar icon key yang sedang disembunyikan (filter aktif menampilkan selain daftar ini). */
  hiddenIconKeys?: ReadonlySet<string>;
  /** Toggle sembunyikan/tampilkan satu kategori ikon. */
  onToggleIcon?: (iconKey: string) => void;
  /** Reset semua filter kategori agar semua marker tampil kembali. */
  onResetAll?: () => void;
  /** Mode floating overlay compact di dalam container peta (default true). */
  floating?: boolean;
  /** Optional custom keys to prioritize at the front of the legend (e.g. categories present on map). */
  priorityKeys?: string[];
}

/**
 * Compact floating Map Legend di dalam area peta (bottom-center).
 * - Tinggi ~50px, ikon PNG asli 22px, teks 11.5px.
 * - Lebar terbatas: ~3 kategori terlihat di mobile, ~4 kategori di desktop.
 * - Geser horizontal (touch swipe / mouse wheel / tombol panah) tanpa scrollbar.
 * - Klik kategori untuk toggle tampil/sembunyi marker secara langsung tanpa reload peta.
 */
export function IconLegendStrip({
  hiddenIconKeys,
  onToggleIcon,
  onResetAll,
  floating = true,
  priorityKeys,
}: IconLegendStripProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const items = priorityKeys && priorityKeys.length > 0
    ? [
        ...priorityKeys
          .map((k) => MARKER_CATALOG.find((item) => item.key === k))
          .filter((x): x is (typeof MARKER_CATALOG)[number] => Boolean(x)),
        ...MARKER_CATALOG.filter((item) => !priorityKeys.includes(item.key)),
      ]
    : MARKER_CATALOG;

  const hiddenCount = hiddenIconKeys ? hiddenIconKeys.size : 0;

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -220 : 220, behavior: 'smooth' });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const containerClass = floating
    ? 'pointer-events-auto flex h-[50px] w-fit max-w-[calc(100%-56px)] items-center gap-1 rounded-2xl border border-[#DCE5EF] bg-white/95 px-2 shadow-[0_8px_24px_-8px_rgba(22,58,95,0.28)] backdrop-blur-md sm:max-w-[464px]'
    : 'flex h-[50px] w-full items-center gap-1 border-t border-[#E7ECF2] bg-white px-2';

  return (
    <div className={containerClass} role="region" aria-label="Filter legenda kategori peta">
      <button
        type="button"
        aria-label="Geser legenda ke kiri"
        onClick={() => handleScroll('left')}
        className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#163A5F] transition-colors hover:bg-[#EAF3FB] sm:inline-flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {/* Strictly sized viewport showing ~3 items on mobile, ~4 items on desktop */}
      <div
        ref={scrollerRef}
        onWheel={handleWheel}
        className="no-scrollbar flex min-w-0 flex-1 touch-pan-x flex-nowrap items-center gap-1.5 overflow-x-auto scroll-smooth px-0.5 [mask-image:linear-gradient(to_right,black_calc(100%-18px),transparent)]"
      >
        {items.map((item) => {
          const isHidden = hiddenIconKeys ? hiddenIconKeys.has(item.key) : false;
          const isVisible = !isHidden;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleIcon?.(item.key)}
              aria-pressed={isVisible}
              title={
                isVisible
                  ? `Sembunyikan kategori ${item.label} (${item.description})`
                  : `Tampilkan kembali kategori ${item.label}`
              }
              className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-[11.5px] font-semibold transition-all ${
                isVisible
                  ? 'border-[#DCE5EF] bg-white text-[#163A5F] shadow-[0_1px_3px_rgba(22,58,95,0.08)] hover:border-[#3978B8]/50 hover:bg-[#F7F9FC]'
                  : 'border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B] opacity-45 hover:opacity-75'
              }`}
            >
              <MarkerPinIcon iconKey={item.key} size={22} />
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>

      {hiddenCount > 0 && onResetAll && (
        <button
          type="button"
          onClick={onResetAll}
          title="Tampilkan semua kategori kembali"
          aria-label="Reset filter legenda"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF3FB] text-[#163A5F] transition-colors hover:bg-[#d8e9f8]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}

      <button
        type="button"
        aria-label="Geser legenda ke kanan"
        onClick={() => handleScroll('right')}
        className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#163A5F] transition-colors hover:bg-[#EAF3FB] sm:inline-flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
