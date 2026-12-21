import {
  AlertTriangle,
  Bike,
  Car,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  MousePointerClick,
  Navigation,
  Route as RouteIcon,
  X,
} from 'lucide-react';
import { formatRouteDistance, formatRouteDuration } from '../../lib/routing';
import { buildGoogleMapsUrl } from '../../utils/gis';
import { classifyGpsAccuracy } from '../../utils/navigation';
import type { LiveGpsStatus } from '../../hooks/useLiveLocation';
import type { PlaceLocation, RouteMode, RouteOption } from '../../types/gis';

export interface RouteOriginState {
  latitude: number;
  longitude: number;
  label: string;
  source: 'gps' | 'manual';
  accuracy?: number;
}

interface RoutePreviewPanelProps {
  destination: PlaceLocation;
  origin: RouteOriginState | null;
  gpsStatus: LiveGpsStatus;
  gpsErrorMessage: string;
  pickingOrigin: boolean;
  routeMode: RouteMode;
  routes: RouteOption[];
  activeRouteIndex: number;
  routingLoading: boolean;
  routeError: string;
  onChangeMode: (mode: RouteMode) => void;
  onSelectRouteIndex: (index: number) => void;
  onRequestGps: () => void;
  onTogglePickOrigin: () => void;
  onStartNavigation: () => void;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{ id: RouteMode; label: string; Icon: typeof Car }> = [
  { id: 'driving', label: 'Mobil', Icon: Car },
  { id: 'bike', label: 'Sepeda', Icon: Bike },
  { id: 'foot', label: 'Jalan Kaki', Icon: Footprints },
];

export function RoutePreviewPanel({
  destination,
  origin,
  gpsStatus,
  gpsErrorMessage,
  pickingOrigin,
  routeMode,
  routes,
  activeRouteIndex,
  routingLoading,
  routeError,
  onChangeMode,
  onSelectRouteIndex,
  onRequestGps,
  onTogglePickOrigin,
  onStartNavigation,
  onClose,
}: RoutePreviewPanelProps) {
  const activeRoute = routes[activeRouteIndex] ?? null;
  const accuracyInfo =
    origin?.source === 'gps' && typeof origin.accuracy === 'number'
      ? classifyGpsAccuracy(origin.accuracy)
      : null;

  const isWaitingGps =
    !origin && (gpsStatus === 'searching' || gpsStatus === 'idle');
  const hasGpsFailure =
    !origin &&
    (gpsStatus === 'denied' || gpsStatus === 'timeout' || gpsStatus === 'unavailable');

  return (
    <div
      role="dialog"
      aria-label={`Preview rute menuju ${destination.name}`}
      className="pointer-events-auto relative flex max-h-[68vh] w-full flex-col overflow-hidden rounded-[22px] border border-[#DCE5EF] bg-white/98 shadow-[0_18px_46px_-14px_rgba(22,58,95,0.38)] backdrop-blur-md lg:max-h-[calc(100dvh-120px)]"
    >
      {/* Header */}
      <div className="border-b border-[#E7ECF2] px-4 pb-3 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
              Rute Menuju {destination.name}
            </p>
            {activeRoute && !routingLoading ? (
              <p className="mt-0.5 flex items-baseline gap-2 text-[#163A5F]">
                <span className="font-mono text-lg font-extrabold">
                  {formatRouteDuration(activeRoute.durationSeconds)}
                </span>
                <span className="text-xs font-semibold text-[#52657A]">
                  • {formatRouteDistance(activeRoute.distanceMeters)}
                </span>
              </p>
            ) : routingLoading ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#52657A]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                Menghitung rute terbaik...
              </p>
            ) : isWaitingGps ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Mencari lokasi GPS...
              </p>
            ) : (
              <p className="mt-0.5 text-xs font-semibold text-[#64748B]">
                Menentukan titik awal perjalanan
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Batalkan preview rute"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#163A5F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Origin & Destination Summary */}
        <div className="mt-2.5 space-y-1.5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-2.5 text-xs">
          <div className="flex items-start gap-2">
            <span
              className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-white shadow ${
                origin?.source === 'gps'
                  ? 'bg-[#2563EB]'
                  : origin?.source === 'manual'
                    ? 'bg-[#10B981]'
                    : 'bg-[#94A3B8]'
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8492A6]">
                Lokasi Awal
              </p>
              <p className="truncate font-semibold text-[#172B40]">
                {origin
                  ? origin.label
                  : isWaitingGps
                    ? 'Mencari lokasi GPS...'
                    : 'Belum ditentukan'}
              </p>
              {accuracyInfo && (
                <p
                  className={`mt-0.5 text-[10.5px] font-medium ${
                    accuracyInfo.tier === 'high'
                      ? 'text-[#059669]'
                      : accuracyInfo.tier === 'medium'
                        ? 'text-[#D97706]'
                        : 'text-[#DC2626]'
                  }`}
                >
                  {accuracyInfo.label}
                </p>
              )}
            </div>
          </div>

          <div className="ml-1 h-2 border-l border-dashed border-[#CBD5E1]" />

          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8492A6]">
                Tujuan
              </p>
              <p className="truncate font-semibold text-[#172B40]">{destination.name}</p>
            </div>
          </div>
        </div>

        {/* GPS Failed / Warning Notice */}
        {hasGpsFailure && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p className="leading-snug">{gpsErrorMessage}</p>
          </div>
        )}

        {/* Quick Origin Controls */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onRequestGps}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
              origin?.source === 'gps'
                ? 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#DCE5EF] bg-white text-[#163A5F] hover:bg-[#EAF3FB]'
            }`}
          >
            <Crosshair className="h-3 w-3 text-[#2563EB]" />
            Perbarui GPS
          </button>
          <button
            type="button"
            onClick={onTogglePickOrigin}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
              pickingOrigin
                ? 'border-[#163A5F] bg-[#163A5F] text-white'
                : 'border-[#DCE5EF] bg-white text-[#163A5F] hover:bg-[#EAF3FB]'
            }`}
          >
            <MousePointerClick className="h-3 w-3" />
            {pickingOrigin ? 'Klik Titik di Peta...' : 'Pilih Titik di Peta'}
          </button>
        </div>

        {/* Transport Mode Selector */}
        <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-[#F1F5F9] p-1">
          {MODE_OPTIONS.map(({ id, label, Icon }) => {
            const active = routeMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeMode(id)}
                className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#163A5F] text-white shadow-sm'
                    : 'text-[#52657A] hover:text-[#163A5F]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[10px] text-[#8492A6]">
          Profil sepeda motor belum tersedia di layanan routing publik.
        </p>
      </div>

      {/* Scrollable Route Options & Errors */}
      {(routeError || routes.length > 1) && (
        <div className="space-y-2 overflow-y-auto px-4 py-2.5">
          {routeError && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B]">
              <p className="font-semibold">Rute gagal dihitung</p>
              <p className="mt-0.5">{routeError}</p>
            </div>
          )}

          {routes.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {routes.map((r, idx) => {
                const isActive = idx === activeRouteIndex;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRouteIndex(idx)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-left text-[11px] transition-colors ${
                      isActive
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#163A5F]'
                        : 'border-[#E7ECF2] bg-white text-[#52657A] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-bold">
                      <RouteIcon className="h-3 w-3 text-[#2563EB]" />
                      {idx === 0 ? 'Utama' : `Alternatif ${idx}`}
                    </span>
                    <span className="ml-1.5 font-mono font-semibold text-[#2563EB]">
                      {formatRouteDuration(r.durationSeconds)} · {formatRouteDistance(r.distanceMeters)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Primary Action Bar: MULAI PERJALANAN */}
      <div className="flex items-center gap-2 border-t border-[#E7ECF2] bg-white px-4 py-3">
        <button
          type="button"
          disabled={!activeRoute || routingLoading}
          onClick={onStartNavigation}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#163A5F] px-5 text-xs font-bold uppercase tracking-wide text-white shadow-md transition-colors hover:bg-[#102c48] disabled:cursor-not-allowed disabled:bg-[#CBD5E1]"
        >
          <Navigation className="h-4 w-4" />
          Mulai Perjalanan
        </button>

        <a
          href={buildGoogleMapsUrl(
            destination.latitude,
            destination.longitude,
            destination.name,
          )}
          target="_blank"
          rel="noopener noreferrer"
          title="Buka di Google Maps"
          aria-label="Buka di Google Maps"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DCE5EF] bg-white text-[#163A5F] hover:bg-[#EAF3FB]"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
