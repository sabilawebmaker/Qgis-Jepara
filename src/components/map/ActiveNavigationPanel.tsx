import {
  AlertTriangle,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Crosshair,
  Flag,
  Loader2,
  RotateCcw,
  Square,
} from 'lucide-react';
import { formatRouteDistance, formatRouteDuration } from '../../lib/routing';
import { classifyGpsAccuracy, formatEtaClock } from '../../utils/navigation';
import type { GpsFix, PlaceLocation, RouteStep } from '../../types/gis';

interface ActiveNavigationBannerProps {
  nextStep: { step: RouteStep; index: number; distanceMeters: number } | null;
  offRoute: boolean;
  rerouting: boolean;
}

function ManeuverIcon({ type, modifier }: { type?: string; modifier?: string }) {
  if (type === 'arrive') return <Flag className="h-6 w-6 shrink-0" />;
  if (modifier === 'uturn') return <RotateCcw className="h-6 w-6 shrink-0" />;
  if (modifier && modifier.includes('left')) return <CornerUpLeft className="h-6 w-6 shrink-0" />;
  if (modifier && modifier.includes('right')) return <CornerUpRight className="h-6 w-6 shrink-0" />;
  return <ArrowUp className="h-6 w-6 shrink-0" />;
}

/**
 * Banner instruksi belokan berikutnya (atas layar saat navigasi aktif).
 */
export function ActiveNavigationBanner({
  nextStep,
  offRoute,
  rerouting,
}: ActiveNavigationBannerProps) {
  return (
    <div className="pointer-events-auto space-y-2">
      <div className="flex items-center gap-3 rounded-2xl bg-[#163A5F] px-4 py-3 text-white shadow-2xl">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
          <ManeuverIcon type={nextStep?.step.type} modifier={nextStep?.step.modifier} />
        </div>
        <div className="min-w-0 flex-1">
          {nextStep ? (
            <>
              <p className="font-mono text-lg font-extrabold leading-tight">
                {formatRouteDistance(nextStep.distanceMeters)}
              </p>
              <p className="mt-0.5 line-clamp-2 text-xs font-medium text-white/90">
                {nextStep.step.instruction}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold">Ikuti garis rute biru menuju tujuan</p>
          )}
        </div>
      </div>

      {offRoute && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-3.5 py-2 text-xs font-semibold text-[#92400E] shadow-md"
        >
          {rerouting ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>
            {rerouting
              ? 'Anda keluar dari jalur — menghitung ulang rute...'
              : 'Anda keluar dari jalur rute aktif.'}
          </span>
        </div>
      )}
    </div>
  );
}

interface ActiveNavigationFooterProps {
  destination: PlaceLocation;
  remainingDistanceMeters: number;
  remainingDurationSeconds: number;
  gpsFix: GpsFix | null;
  followUser: boolean;
  onRecenter: () => void;
  onEndNavigation: () => void;
}

/**
 * Panel bawah saat mode navigasi aktif: sisa jarak, ETA, akurasi GPS, Pusatkan, dan Akhiri Navigasi.
 */
export function ActiveNavigationFooter({
  destination,
  remainingDistanceMeters,
  remainingDurationSeconds,
  gpsFix,
  followUser,
  onRecenter,
  onEndNavigation,
}: ActiveNavigationFooterProps) {
  const etaClock = formatEtaClock(remainingDurationSeconds);
  const accInfo = gpsFix ? classifyGpsAccuracy(gpsFix.accuracy) : null;

  return (
    <div
      role="dialog"
      aria-label={`Navigasi aktif menuju ${destination.name}`}
      className="pointer-events-auto rounded-[22px] border border-[#DCE5EF] bg-white/98 p-3.5 shadow-[0_18px_46px_-14px_rgba(22,58,95,0.4)] backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold text-[#163A5F]">
              {formatRouteDuration(remainingDurationSeconds)}
            </span>
            <span className="text-xs font-semibold text-[#52657A]">
              • {formatRouteDistance(remainingDistanceMeters)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#52657A]">
            Tiba ~{etaClock} • {destination.name}
          </p>
          {accInfo && (
            <p
              className={`mt-0.5 text-[10.5px] font-semibold ${
                accInfo.tier === 'high'
                  ? 'text-[#059669]'
                  : accInfo.tier === 'medium'
                    ? 'text-[#D97706]'
                    : 'text-[#DC2626]'
              }`}
            >
              {accInfo.label}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!followUser && (
            <button
              type="button"
              onClick={onRecenter}
              aria-label="Pusatkan ke lokasi saya"
              title="Pusatkan ke lokasi saya"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#2563EB]/30 bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] sm:w-auto sm:px-3"
            >
              <Crosshair className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Pusatkan</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEndNavigation}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#DC2626] px-4 text-xs font-bold uppercase tracking-wide text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
          >
            <Square className="h-3 w-3 fill-current" />
            Akhiri Navigasi
          </button>
        </div>
      </div>
    </div>
  );
}
