import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Loader2, MapPin, RotateCcw, Search, X } from 'lucide-react';
import { JEPARA_CENTER } from '../../lib/constants';
import { searchNominatim } from '../../lib/geocoding';
import { formatCoord } from '../../utils/gis';
import { getMarkerAssetUrl, getMarkerDef } from '../../lib/marker-catalog';
import type { NominatimResult } from '../../types/gis';

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  markerColor?: string;
  markerIcon?: string;
  markerLabel?: string;
  onChangeCoordinates: (lat: number | null, lng: number | null) => void;
  onSuggestionSelect?: (result: NominatimResult) => void;
  defaultCenter?: [number, number];
  defaultZoom?: number;
}

function createPickerIcon(_color: string, iconKey: string, label: string) {
  const def = getMarkerDef(iconKey);
  const assetUrl = getMarkerAssetUrl(def.key);

  const root = document.createElement('div');
  root.className = 'inline-flex items-center gap-1.5 rounded-full border border-[#163A5F] bg-[#163A5F] px-2.5 py-1 text-white shadow-lg whitespace-nowrap';
  root.style.transform = 'translate(-14px, -50%)';

  if (assetUrl) {
    const img = document.createElement('img');
    img.src = assetUrl;
    img.alt = def.label;
    img.width = 22;
    img.height = 22;
    img.style.width = '22px';
    img.style.height = '22px';
    img.style.objectFit = 'contain';
    img.style.flexShrink = '0';
    root.appendChild(img);
  }

  const lbl = document.createElement('span');
  lbl.textContent = label.trim() || def.label;
  lbl.style.fontSize = '12px';
  lbl.style.fontWeight = '700';
  lbl.style.maxWidth = '160px';
  lbl.style.overflow = 'hidden';
  lbl.style.textOverflow = 'ellipsis';
  root.appendChild(lbl);

  return L.divIcon({
    className: 'custom-gis-pin',
    html: root,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function LocationPickerMap({
  latitude,
  longitude,
  markerColor = '#3978B8',
  markerIcon = 'map-pin',
  markerLabel = '',
  onChangeCoordinates,
  onSuggestionSelect,
  defaultCenter = [JEPARA_CENTER.latitude, JEPARA_CENTER.longitude],
  defaultZoom = JEPARA_CENTER.zoom,
}: LocationPickerMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChangeCoordinates);
  onChangeRef.current = onChangeCoordinates;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null ? [latitude, longitude] : defaultCenter;
    const initialZoom = latitude !== null && longitude !== null ? 16 : defaultZoom;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      onChangeRef.current(
        Number(event.latlng.lat.toFixed(6)),
        Number(event.latlng.lng.toFixed(6)),
      );
    });

    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Update draggable marker position & live category icon/color
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    const icon = createPickerIcon(markerColor, markerIcon, markerLabel);
    if (!markerRef.current) {
      const marker = L.marker([latitude, longitude], {
        icon,
        draggable: true,
        autoPan: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
      markerRef.current.setIcon(icon);
    }
  }, [latitude, longitude, markerColor, markerIcon, markerLabel]);

  // Debounced Nominatim search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setSearchError('');
      setHasSearched(false);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      try {
        const items = await searchNominatim(trimmed, controller.signal);
        setResults(items);
        setHasSearched(true);
      } catch (err) {
        if (controller.signal.aborted) return;
        setSearchError(
          err instanceof Error ? err.message : 'Gagal menghubungi layanan pencarian lokasi.',
        );
        setResults([]);
        setHasSearched(true);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 550);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [query]);

  const handleSelectResult = (item: NominatimResult) => {
    const lat = Number(item.latitude.toFixed(6));
    const lng = Number(item.longitude.toFixed(6));
    onChangeCoordinates(lat, lng);
    onSuggestionSelect?.(item);
    mapRef.current?.flyTo([lat, lng], 17, { duration: 0.6 });
    setResults([]);
    setHasSearched(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white shadow-sm">
      <div className="relative border-b border-[#E7ECF2] p-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#8492A6]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama tempat, pantai, jalan, atau desa..."
            aria-label="Cari lokasi pada peta"
            className="w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] py-2.5 pl-9 pr-9 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:border-[#3978B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3978B8]/20"
          />
          {searching && <Loader2 className="absolute right-3 h-4 w-4 animate-spin text-[#3978B8]" />}
          {!searching && query && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => {
                setQuery('');
                setResults([]);
                setHasSearched(false);
              }}
              className="absolute right-2.5 rounded p-0.5 text-[#8492A6] hover:text-[#172B40]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {(results.length > 0 || searchError || (hasSearched && !searching)) && (
          <div className="absolute left-3 right-3 top-[60px] z-[600] max-h-60 overflow-y-auto rounded-xl border border-[#E7ECF2] bg-white shadow-lg">
            {searchError && <p className="px-3 py-2.5 text-xs text-[#DC5555]">{searchError}</p>}
            {!searchError && results.length === 0 && hasSearched && (
              <p className="px-3 py-2.5 text-xs text-[#8492A6]">
                Lokasi tidak ditemukan. Silakan klik titik langsung pada peta.
              </p>
            )}
            {results.map((item) => (
              <button
                key={item.placeId}
                type="button"
                onClick={() => handleSelectResult(item)}
                className="flex w-full items-start gap-2.5 border-b border-[#F1F5F9] px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-[#EAF3FB]/60"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#3978B8]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#172B40]">{item.shortName}</p>
                  <p className="line-clamp-1 text-xs text-[#8492A6]">{item.displayName}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative min-h-[380px] flex-1 bg-[#CBE5F5] lg:min-h-[480px]">
        <div
          ref={mapContainerRef}
          data-testid="location-picker-map"
          className="h-full w-full cursor-crosshair"
        />
        {latitude === null || longitude === null ? (
          <div className="pointer-events-none absolute left-3 top-3 z-[400] max-w-[260px] rounded-xl border border-[#E7ECF2] bg-white/95 px-3 py-2 text-xs text-[#172B40] shadow-sm">
            Klik langsung pada peta untuk menentukan titik. Warna & ikon marker mengikuti kategori yang dipilih.
          </div>
        ) : null}

        <div className="absolute right-3 top-3 z-[400] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo(defaultCenter, defaultZoom, { duration: 0.5 })}
            title="Pusatkan ke Kabupaten Jepara"
            aria-label="Pusatkan ke Jepara"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7ECF2] bg-white text-[#163A5F] shadow-sm hover:bg-[#EAF3FB]"
          >
            <MapPin className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeCoordinates(null, null);
              mapRef.current?.flyTo(defaultCenter, defaultZoom, { duration: 0.5 });
            }}
            title="Reset marker"
            aria-label="Reset marker"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7ECF2] bg-white text-[#163A5F] shadow-sm hover:text-[#DC5555]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7ECF2] bg-[#F7F9FC] px-4 py-3 text-xs">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-[#8492A6]">Latitude</span>
            <p className="font-mono font-semibold tabular-nums text-[#163A5F]">
              {formatCoord(latitude)}
            </p>
          </div>
          <div className="h-6 w-px bg-[#E7ECF2]" />
          <div>
            <span className="text-[#8492A6]">Longitude</span>
            <p className="font-mono font-semibold tabular-nums text-[#163A5F]">
              {formatCoord(longitude)}
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="font-semibold text-[#163A5F]">WGS84 · EPSG:4326</span>
          <p className="text-[11px] text-[#8492A6]">
            {latitude !== null ? 'Geser marker untuk akurasi' : 'Belum ada titik dipilih'}
          </p>
        </div>
      </div>
    </div>
  );
}
