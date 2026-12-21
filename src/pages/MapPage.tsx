import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  MapPin,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  ActiveNavigationBanner,
  ActiveNavigationFooter,
} from '../components/map/ActiveNavigationPanel';
import { FloatingLocationCard } from '../components/map/FloatingLocationCard';
import { JeparaMap } from '../components/map/JeparaMap';
import {
  RoutePreviewPanel,
  type RouteOriginState,
} from '../components/map/RoutePreviewPanel';
import { LocationImage } from '../components/ui/LocationImage';
import { MarkerPinIcon } from '../components/ui/MarkerPinIcon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { INITIAL_CATEGORIES, JEPARA_CENTER, JEPARA_REGIONS } from '../lib/constants';
import {
  fetchCategories,
  fetchLocations,
  fetchUserFavorites,
  toggleFavorite,
} from '../lib/firestore-service';
import { getMarkerDef, inferMarkerIconFromText } from '../lib/marker-catalog';
import { fetchRoutes } from '../lib/routing';
import {
  filterAndSortLocations,
  formatDistanceKm,
  formatRatingText,
} from '../utils/gis';
import { haversineDistanceKm } from '../utils/map-clustering';
import { getCategoryIconComponent } from '../utils/marker-icons';
import {
  estimateRemainingProgress,
  findNextManeuverStep,
  isOffRoute,
  OFF_ROUTE_THRESHOLD_METERS,
} from '../utils/navigation';
import type { Category, PlaceLocation, RouteMode, RouteOption } from '../types/gis';

const REROUTE_COOLDOWN_MS = 8_000;

export function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [locations, setLocations] = useState<PlaceLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES.map((c) => ({ ...c })),
  );
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [savingFav, setSavingFav] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || 'all');
  const [region, setRegion] = useState(searchParams.get('region') || 'all');
  const [hiddenIconKeys, setHiddenIconKeys] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<'name-asc' | 'rating' | 'nearest'>('name-asc');
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedLoc, setSelectedLoc] = useState<PlaceLocation | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(searchParams.get('fullscreen') === '1');

  // Lock body scroll & handle Escape while in fullscreen map mode
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // Real-time high-accuracy Browser Geolocation hook (no cache, no DB history)
  const liveGps = useLiveLocation();

  // Interactive routing & active navigation state
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [routeMode, setRouteMode] = useState<RouteMode>('driving');
  const [routeOrigin, setRouteOrigin] = useState<RouteOriginState | null>(null);
  const [pickingOrigin, setPickingOrigin] = useState(false);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [navigationActive, setNavigationActive] = useState(false);
  const [followUser, setFollowUser] = useState(false);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [rerouting, setRerouting] = useState(false);
  const lastRerouteAtRef = useRef(0);
  const rerouteAbortRef = useRef<AbortController | null>(null);

  // Sync URL query params if user clicks navbar category dropdown while already on /peta
  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramQ = searchParams.get('q');
    if (paramCat) setCategoryId(paramCat);
    if (paramQ !== null) setSearch(paramQ);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [locs, cats] = await Promise.all([
          fetchLocations({ includeDrafts: false, maxResults: 200 }),
          fetchCategories(),
        ]);
        if (!active) return;
        setLocations(locs);
        if (cats.length > 0) setCategories(cats);

        const focusId = searchParams.get('focus');
        const wantRoute = searchParams.get('route') === '1';
        if (focusId) {
          const found = locs.find((l) => l.id === focusId || l.slug === focusId);
          if (found) {
            setSelectedLoc(found);
            if (wantRoute) {
              setRouteOrigin(null);
              setRoutePanelOpen(true);
              liveGps.startTracking({ forceFreshFix: true });
            }
          }
        }
      } catch (err) {
        console.warn('Gagal memuat data peta:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      setFavoriteIds(new Set());
      return;
    }
    fetchUserFavorites(user.uid)
      .then((favs) => {
        if (active) setFavoriteIds(new Set(favs.map((f) => f.locationId)));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user]);

  // Keep userCoords synced with real live GPS fix
  useEffect(() => {
    if (liveGps.fix) {
      setUserCoords({
        latitude: liveGps.fix.latitude,
        longitude: liveGps.fix.longitude,
      });
    }
  }, [liveGps.fix]);

  // Keep routeOrigin synced with real live GPS while previewing (never falling back to hardcoded city center)
  useEffect(() => {
    if (!routePanelOpen || navigationActive || !liveGps.fix) return;
    const { latitude, longitude, accuracy } = liveGps.fix;
    setRouteOrigin((prev) => {
      if (prev && prev.source === 'manual') return prev;
      if (!prev) {
        return {
          latitude,
          longitude,
          label: 'Posisi GPS Anda',
          source: 'gps',
          accuracy,
        };
      }
      const movedMeters =
        haversineDistanceKm(prev.latitude, prev.longitude, latitude, longitude) * 1000;
      // Avoid spamming OSRM reroutes on small 2-15m GPS drift while previewing
      if (movedMeters < 20) {
        if (prev.accuracy !== accuracy) {
          return { ...prev, accuracy };
        }
        return prev;
      }
      return {
        latitude,
        longitude,
        label: 'Posisi GPS Anda',
        source: 'gps',
        accuracy,
      };
    });
  }, [routePanelOpen, navigationActive, liveGps.fix]);

  // Fetch live OSRM / OSM routes whenever preview route panel is open with a valid origin
  useEffect(() => {
    if (!routePanelOpen || navigationActive || !selectedLoc || !routeOrigin) {
      return;
    }

    const controller = new AbortController();
    setRoutingLoading(true);
    setRouteError('');

    fetchRoutes(
      { latitude: routeOrigin.latitude, longitude: routeOrigin.longitude },
      { latitude: selectedLoc.latitude, longitude: selectedLoc.longitude },
      routeMode,
      controller.signal,
    )
      .then((result) => {
        setRoutes(result);
        setActiveRouteIndex(0);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setRoutes([]);
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Tidak dapat menghitung rute saat ini. Silakan coba lagi.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRoutingLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    routePanelOpen,
    navigationActive,
    selectedLoc,
    routeOrigin?.latitude,
    routeOrigin?.longitude,
    routeMode,
  ]);

  const catById = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const baseFiltered = useMemo(
    () =>
      filterAndSortLocations(locations, {
        search,
        categoryId,
        region,
        sort: sort === 'nearest' && !userCoords ? 'name-asc' : sort,
        userCoords,
      }),
    [locations, search, categoryId, region, sort, userCoords],
  );

  const filtered = useMemo(() => {
    if (hiddenIconKeys.size === 0) return baseFiltered;
    return baseFiltered.filter((loc) => {
      const iconKey =
        loc.markerIcon ||
        inferMarkerIconFromText(loc.name, loc.categoryName, loc.description);
      return !hiddenIconKeys.has(iconKey);
    });
  }, [baseFiltered, hiddenIconKeys]);

  const handleToggleLegendIcon = useCallback((iconKey: string) => {
    setHiddenIconKeys((prev) => {
      const next = new Set(prev);
      if (next.has(iconKey)) next.delete(iconKey);
      else next.add(iconKey);
      return next;
    });
  }, []);

  const closeRoutePanel = useCallback(() => {
    rerouteAbortRef.current?.abort();
    rerouteAbortRef.current = null;
    setNavigationActive(false);
    setFollowUser(false);
    setRerouting(false);
    setRoutePanelOpen(false);
    setPickingOrigin(false);
    setRoutes([]);
    setRouteOrigin(null);
    setActiveRouteIndex(0);
    setRouteError('');
    liveGps.stopTracking();
  }, [liveGps]);

  const handleOpenRoute = useCallback(
    (loc: PlaceLocation) => {
      setSelectedLoc(loc);
      setSheetOpen(false);
      setNavigationActive(false);
      setFollowUser(false);
      setPickingOrigin(false);
      setRoutes([]);
      setActiveRouteIndex(0);
      setRouteError('');
      setRouteOrigin(
        liveGps.fix
          ? {
              latitude: liveGps.fix.latitude,
              longitude: liveGps.fix.longitude,
              label: 'Posisi GPS Anda',
              source: 'gps',
              accuracy: liveGps.fix.accuracy,
            }
          : null,
      );
      setRoutePanelOpen(true);
      liveGps.startTracking({ forceFreshFix: !liveGps.fix });
    },
    [liveGps],
  );

  const handleRefreshGpsOrigin = useCallback(() => {
    setPickingOrigin(false);
    setRouteOrigin((prev) => (prev?.source === 'manual' ? null : prev));
    liveGps.startTracking({ forceFreshFix: true });
  }, [liveGps]);

  const handlePickOrigin = useCallback((coords: { latitude: number; longitude: number }) => {
    setRouteOrigin({
      latitude: coords.latitude,
      longitude: coords.longitude,
      label: `Titik Peta (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`,
      source: 'manual',
    });
    setPickingOrigin(false);
  }, []);

  const handleStartNavigation = useCallback(() => {
    if (!selectedLoc || !routes[activeRouteIndex]) return;
    setPickingOrigin(false);
    setNavigationActive(true);
    setFollowUser(true);
    setIsFullscreen(true);
    setRecenterNonce((n) => n + 1);
    liveGps.startTracking();
  }, [activeRouteIndex, liveGps, routes, selectedLoc]);

  const handleEndNavigation = useCallback(() => {
    closeRoutePanel();
  }, [closeRoutePanel]);

  const handleRequestLocate = useCallback(() => {
    liveGps.startTracking();
    if (navigationActive) {
      setFollowUser(true);
      setRecenterNonce((n) => n + 1);
    }
  }, [liveGps, navigationActive]);

  const handleReset = () => {
    setSearch('');
    setCategoryId('all');
    setRegion('all');
    setHiddenIconKeys(new Set());
    setSort('name-asc');
    setSelectedLoc(null);
    closeRoutePanel();
    setSearchParams({});
  };

  const handleToggleFavorite = async (loc: PlaceLocation) => {
    if (!user) {
      showToast('Silakan login terlebih dahulu untuk menyimpan lokasi favorit.', 'info');
      navigate('/login');
      return;
    }
    setSavingFav(true);
    try {
      const currentlySaved = favoriteIds.has(loc.id);
      const savedNow = await toggleFavorite(user.uid, loc, currentlySaved);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (savedNow) next.add(loc.id);
        else next.delete(loc.id);
        return next;
      });
      showToast(
        savedNow ? `"${loc.name}" disimpan ke favorit.` : `"${loc.name}" dihapus dari favorit.`,
        'success',
      );
    } catch {
      showToast('Gagal memperbarui status favorit.', 'error');
    } finally {
      setSavingFav(false);
    }
  };

  const selectedCat = selectedLoc ? catById.get(selectedLoc.categoryId) : undefined;
  const selectedIsFav = selectedLoc ? favoriteIds.has(selectedLoc.id) : false;
  const activeRoute = routes[activeRouteIndex] ?? null;

  // Live active navigation calculations
  const navCoords = navigationActive ? liveGps.fix : null;
  const navProgress = useMemo(() => {
    if (!navigationActive || !activeRoute || !navCoords) {
      return activeRoute
        ? {
            remainingDistanceMeters: activeRoute.distanceMeters,
            remainingDurationSeconds: activeRoute.durationSeconds,
            distanceFromRouteMeters: 0,
          }
        : null;
    }
    return estimateRemainingProgress(navCoords.latitude, navCoords.longitude, activeRoute);
  }, [navigationActive, activeRoute, navCoords]);

  const nextManeuverStep = useMemo(() => {
    if (!navigationActive || !activeRoute || !navCoords) return null;
    return findNextManeuverStep(navCoords.latitude, navCoords.longitude, activeRoute.steps);
  }, [navigationActive, activeRoute, navCoords]);

  const offRoute = useMemo(() => {
    if (!navigationActive || !activeRoute || !navCoords) return false;
    return isOffRoute(
      navCoords.latitude,
      navCoords.longitude,
      activeRoute.geometry,
      OFF_ROUTE_THRESHOLD_METERS,
    );
  }, [navigationActive, activeRoute, navCoords]);

  // Throttled live rerouting when user leaves active route (> 65m)
  useEffect(() => {
    if (!navigationActive || !offRoute || !liveGps.fix || !selectedLoc || rerouting) return;
    const now = Date.now();
    if (now - lastRerouteAtRef.current < REROUTE_COOLDOWN_MS) return;

    lastRerouteAtRef.current = now;
    const controller = new AbortController();
    rerouteAbortRef.current?.abort();
    rerouteAbortRef.current = controller;
    setRerouting(true);

    fetchRoutes(
      { latitude: liveGps.fix.latitude, longitude: liveGps.fix.longitude },
      { latitude: selectedLoc.latitude, longitude: selectedLoc.longitude },
      routeMode,
      controller.signal,
    )
      .then((updatedRoutes) => {
        if (updatedRoutes.length > 0) {
          setRoutes(updatedRoutes);
          setActiveRouteIndex(0);
          setRouteOrigin({
            latitude: liveGps.fix!.latitude,
            longitude: liveGps.fix!.longitude,
            label: 'Posisi GPS Anda',
            source: 'gps',
            accuracy: liveGps.fix!.accuracy,
          });
        }
      })
      .catch(() => {
        // Keep current route intact if reroute call fails temporarily
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRerouting(false);
        }
      });
  }, [navigationActive, offRoute, liveGps.fix, selectedLoc, routeMode, rerouting]);

  const selectedIconKey = selectedLoc
    ? selectedLoc.markerIcon ||
      inferMarkerIconFromText(
        selectedLoc.name,
        selectedLoc.categoryName,
        selectedLoc.description,
      )
    : null;
  const selectedMarkerDef = selectedIconKey ? getMarkerDef(selectedIconKey) : null;
  void selectedMarkerDef;

  const renderLocationRow = (loc: PlaceLocation) => {
    const cat = catById.get(loc.categoryId);
    const Icon = getCategoryIconComponent(cat?.icon);
    const color = cat?.color || '#3978B8';
    const isSelected = selectedLoc?.id === loc.id;
    const hasRating = loc.rating !== null && loc.rating > 0;
    const iconKey =
      loc.markerIcon ||
      inferMarkerIconFromText(loc.name, loc.categoryName, loc.description);
    const markerDef = getMarkerDef(iconKey);
    const dist = userCoords
      ? haversineDistanceKm(userCoords.latitude, userCoords.longitude, loc.latitude, loc.longitude)
      : null;

    return (
      <button
        key={loc.id}
        type="button"
        onClick={() => {
          setSelectedLoc(loc);
          setSheetOpen(false);
        }}
        className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors ${
          isSelected ? 'bg-[#EAF3FB]' : 'hover:bg-[#F7F9FC]'
        }`}
      >
        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-[#EAF3FB]">
          <LocationImage
            src={loc.imageUrl}
            alt={loc.name}
            category={cat?.name || loc.categoryName}
            categoryIcon={cat?.icon}
            categoryColor={color}
            className="h-full w-full"
          />
          <span className="absolute right-1 top-1 drop-shadow-sm" title={markerDef.label}>
            <MarkerPinIcon
              iconKey={iconKey}
              color={loc.markerColor || undefined}
              size={22}
            />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-[#172B40]">{loc.name}</p>
          <span
            className="mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: `${color}15`, color }}
          >
            <Icon className="h-3 w-3" />
            {loc.categoryName} · {markerDef.label}
          </span>
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 truncate">
              <Star
                className={`h-3 w-3 shrink-0 ${
                  hasRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
                }`}
              />
              <span className={hasRating ? 'font-semibold text-[#172B40]' : 'text-[#8492A6]'}>
                {formatRatingText(loc.rating, loc.ratingCount)}
              </span>
            </span>
            {dist !== null && (
              <span className="shrink-0 font-mono text-[10px] font-medium text-[#8492A6]">
                {formatDistanceKm(dist)}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#8492A6]">
            {loc.address || loc.region}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#8492A6]" />
      </button>
    );
  };

  // Dynamic legend offset so FloatingLocationCard and Map Legend never collide (legend hidden in fullscreen)
  const legendBottomOffsetClass = selectedLoc
    ? 'bottom-[184px] justify-center lg:bottom-3 lg:left-[392px] lg:right-12 lg:justify-center'
    : 'bottom-3 justify-center';

  return (
    <div className="flex h-[calc(100vh-64px)] w-full flex-col overflow-hidden bg-[#CBE5F5]">
      <div className="relative min-h-0 flex-1 lg:grid lg:grid-cols-[380px_1fr]">
        {/* DESKTOP LEFT SIDEBAR (List OR Preview Rute, hidden in fullscreen) */}
        {!isFullscreen && (
          <aside className="hidden h-full min-h-0 flex-col border-r border-[#E7ECF2] bg-white lg:flex">
            {routePanelOpen && selectedLoc && !navigationActive ? (
              <div className="flex h-full min-h-0 flex-col overflow-y-auto p-3">
                <RoutePreviewPanel
                  destination={selectedLoc}
                  origin={routeOrigin}
                  gpsStatus={liveGps.status}
                  gpsErrorMessage={liveGps.errorMessage}
                  pickingOrigin={pickingOrigin}
                  routeMode={routeMode}
                  routes={routes}
                  activeRouteIndex={activeRouteIndex}
                  routingLoading={routingLoading}
                  routeError={routeError}
                  onChangeMode={setRouteMode}
                  onSelectRouteIndex={setActiveRouteIndex}
                  onRequestGps={handleRefreshGpsOrigin}
                  onTogglePickOrigin={() => setPickingOrigin((v) => !v)}
                  onStartNavigation={handleStartNavigation}
                  onClose={closeRoutePanel}
                />
              </div>
            ) : (
            <>
              <div className="border-b border-[#E7ECF2] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="text-base font-bold text-[#163A5F]">Jelajahi Tempat</h1>
                    <p className="text-[11px] text-[#8492A6]">
                      {loading ? 'Memuat lokasi...' : `${filtered.length} lokasi terpetakan`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#3978B8] hover:bg-[#EAF3FB]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Filter
                  </button>
                </div>

                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama tempat, jalan, atau kategori..."
                    aria-label="Cari lokasi di peta"
                    className="w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] py-2 pl-9 pr-8 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian"
                      onClick={() => setSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8492A6] hover:text-[#172B40]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Horizontal Category Chips */}
                <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setCategoryId('all')}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      categoryId === 'all'
                        ? 'bg-[#163A5F] text-white'
                        : 'bg-[#F1F5F9] text-[#52657A] hover:bg-[#EAF3FB]'
                    }`}
                  >
                    Semua
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        categoryId === cat.id
                          ? 'bg-[#163A5F] text-white'
                          : 'bg-[#F1F5F9] text-[#52657A] hover:bg-[#EAF3FB]'
                      }`}
                    >
                      {cat.name.split(' & ')[0]}
                    </button>
                  ))}
                </div>

                {/* Region & Sort Filters */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    aria-label="Filter wilayah kecamatan"
                    className="rounded-lg border border-[#E7ECF2] bg-white px-2.5 py-1.5 text-xs text-[#172B40] focus:border-[#3978B8] focus:outline-none"
                  >
                    <option value="all">Semua Wilayah</option>
                    {JEPARA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'name-asc' | 'rating' | 'nearest')}
                    aria-label="Urutkan lokasi"
                    className="rounded-lg border border-[#E7ECF2] bg-white px-2.5 py-1.5 text-xs text-[#172B40] focus:border-[#3978B8] focus:outline-none"
                  >
                    <option value="name-asc">Nama A–Z</option>
                    <option value="rating">Rating Tertinggi</option>
                    <option value="nearest" disabled={!userCoords}>
                      {userCoords ? 'Terdekat' : 'Terdekat (aktifkan GPS)'}
                    </option>
                  </select>
                </div>

                {hiddenIconKeys.size > 0 && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#EAF3FB] px-3 py-1.5 text-[11px] font-semibold text-[#163A5F]">
                    <span className="truncate">
                      {hiddenIconKeys.size} kategori disembunyikan di peta
                    </span>
                    <button
                      type="button"
                      onClick={() => setHiddenIconKeys(new Set())}
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB] hover:bg-white"
                    >
                      Tampilkan Semua
                    </button>
                  </div>
                )}
              </div>

              {/* Scrollable Location List */}
              <div className="flex-1 divide-y divide-[#F1F5F9] overflow-y-auto p-2.5">
                {loading ? (
                  <div className="space-y-2.5 p-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div key={n} className="h-20 animate-pulse rounded-xl bg-[#F1F5F9]" />
                    ))}
                  </div>
                ) : filtered.length > 0 ? (
                  filtered.map(renderLocationRow)
                ) : (
                  <div className="p-4 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EAF3FB] text-[#3978B8]">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#172B40]">
                      {locations.length === 0
                        ? 'Belum Ada Titik Terverifikasi'
                        : 'Tidak Ada Lokasi Cocok'}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#8492A6]">
                      {locations.length === 0
                        ? 'Titik lokasi akan tampil di peta setelah diverifikasi oleh administrator.'
                        : 'Coba ubah kata kunci pencarian atau filter kategori/ikon.'}
                    </p>
                    <Link
                      to="/kuliner?tab=kandidat"
                      className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#EAF3FB] px-4 py-2 text-xs font-semibold text-[#163A5F]"
                    >
                      Lihat Daftar Kandidat
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
        )}

        {/* MAP CANVAS (Expands to true full-viewport overlay in fullscreen mode) */}
        <div
          className={
            isFullscreen
              ? 'fixed inset-0 z-[900] h-[100dvh] w-screen bg-[#CBE5F5]'
              : 'relative h-full min-h-0 w-full pb-[60px] lg:pb-0'
          }
        >
          <JeparaMap
            locations={baseFiltered}
            categories={categories}
            center={[JEPARA_CENTER.latitude, JEPARA_CENTER.longitude]}
            zoom={JEPARA_CENTER.zoom}
            selectedId={selectedLoc?.id ?? null}
            activeCategoryFilter={categoryId}
            onCategoryFilterChange={(catId) => {
              setCategoryId(catId);
              setSelectedLoc(null);
            }}
            onSelectLocation={(loc) => {
              setSelectedLoc(loc);
              if (routePanelOpen && routeOrigin) {
                setSheetOpen(false);
              }
            }}
            onUserCoordsChange={(coords) => setUserCoords(coords)}
            hiddenIconKeys={hiddenIconKeys}
            onToggleLegendIcon={handleToggleLegendIcon}
            onResetLegendIcons={() => setHiddenIconKeys(new Set())}
            routes={routePanelOpen ? routes : []}
            activeRouteIndex={activeRouteIndex}
            routeOrigin={routePanelOpen ? routeOrigin : null}
            pickingOrigin={pickingOrigin}
            onPickOrigin={handlePickOrigin}
            userLocation={liveGps.fix}
            followUser={navigationActive && followUser}
            navigationActive={navigationActive}
            onUserPanMap={() => setFollowUser(false)}
            recenterNonce={recenterNonce}
            onRequestLocate={handleRequestLocate}
            showControls
            showLegend={!isFullscreen}
            legendBottomOffsetClass={legendBottomOffsetClass}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
            controlsTopClass={
              navigationActive
                ? 'right-3 top-[116px]'
                : isFullscreen
                  ? 'right-3 top-[116px] lg:top-[76px]'
                  : 'right-3 top-[112px] lg:top-3'
            }
            heightClass="h-full"
            testId="discovery-map"
          />

          {/* TOP SEARCH + CATEGORY BAR (Hidden during active navigation so maneuver banner owns top edge) */}
          {!navigationActive && (
            <div
              className={`pointer-events-none absolute left-3 right-3 top-3 z-[410] space-y-2 ${
                isFullscreen
                  ? 'pt-[env(safe-area-inset-top)] lg:flex lg:items-center lg:gap-2.5 lg:space-y-0'
                  : 'lg:hidden'
              }`}
            >
              <div className="pointer-events-auto flex items-center gap-2 lg:w-[400px] lg:shrink-0">
                {isFullscreen && (
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    aria-label="Kembali dari layar penuh"
                    title="Kembali ke tampilan sebelumnya"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#DCE5EF] bg-white/95 px-3 text-xs font-semibold text-[#163A5F] shadow-lg backdrop-blur-sm transition-colors hover:bg-[#EAF3FB]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span className="hidden sm:inline">Kembali</span>
                  </button>
                )}
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#DCE5EF] bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-sm">
                  <Search className="h-4 w-4 shrink-0 text-[#8492A6]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari tempat di Jepara..."
                    aria-label={isFullscreen ? 'Cari tempat di peta layar penuh' : 'Cari tempat di peta mobile'}
                    className="min-w-0 flex-1 bg-transparent text-sm text-[#172B40] placeholder:text-[#8492A6] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Hapus pencarian"
                      onClick={() => setSearch('')}
                      className="text-[#8492A6] hover:text-[#172B40]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="no-scrollbar pointer-events-auto flex min-w-0 items-center gap-1.5 overflow-x-auto pr-2">
                <button
                  type="button"
                  onClick={() => setCategoryId('all')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
                    categoryId === 'all'
                      ? 'bg-[#163A5F] text-white'
                      : 'border border-[#DCE5EF] bg-white/95 text-[#172B40] hover:bg-[#EAF3FB]'
                  }`}
                >
                  Semua
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
                      categoryId === cat.id
                        ? 'bg-[#163A5F] text-white'
                        : 'border border-[#DCE5EF] bg-white/95 text-[#172B40] hover:bg-[#EAF3FB]'
                    }`}
                  >
                    {cat.name.split(' & ')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ACTIVE NAVIGATION BANNER (Top turn-by-turn maneuver + off-route alert) */}
          {navigationActive && selectedLoc && (
            <div className="pointer-events-none absolute left-3 right-3 top-[max(12px,env(safe-area-inset-top))] z-[440] mx-auto max-w-xl">
              <ActiveNavigationBanner
                nextStep={nextManeuverStep}
                offRoute={offRoute}
                rerouting={rerouting}
              />
            </div>
          )}

          {/* ROUTE PREVIEW PANEL (Floating on mobile & fullscreen desktop; rendered in sidebar on normal desktop) */}
          {routePanelOpen && selectedLoc && !navigationActive && (
            <div
              className={`pointer-events-none absolute left-3 right-3 z-[435] lg:bottom-4 lg:left-4 lg:right-auto lg:w-[392px] ${
                isFullscreen
                  ? 'bottom-[max(12px,env(safe-area-inset-bottom))]'
                  : 'bottom-[72px] lg:hidden'
              }`}
            >
              <RoutePreviewPanel
                destination={selectedLoc}
                origin={routeOrigin}
                gpsStatus={liveGps.status}
                gpsErrorMessage={liveGps.errorMessage}
                pickingOrigin={pickingOrigin}
                routeMode={routeMode}
                routes={routes}
                activeRouteIndex={activeRouteIndex}
                routingLoading={routingLoading}
                routeError={routeError}
                onChangeMode={setRouteMode}
                onSelectRouteIndex={setActiveRouteIndex}
                onRequestGps={handleRefreshGpsOrigin}
                onTogglePickOrigin={() => setPickingOrigin((v) => !v)}
                onStartNavigation={handleStartNavigation}
                onClose={closeRoutePanel}
              />
            </div>
          )}

          {/* ACTIVE NAVIGATION FOOTER (Remaining ETA, distance, GPS accuracy, Recenter, Akhiri Navigasi) */}
          {navigationActive && selectedLoc && navProgress && (
            <div className="pointer-events-none absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-3 right-3 z-[440] mx-auto max-w-xl">
              <ActiveNavigationFooter
                destination={selectedLoc}
                remainingDistanceMeters={navProgress.remainingDistanceMeters}
                remainingDurationSeconds={navProgress.remainingDurationSeconds}
                gpsFix={liveGps.fix}
                followUser={followUser}
                onRecenter={() => {
                  setFollowUser(true);
                  setRecenterNonce((n) => n + 1);
                }}
                onEndNavigation={handleEndNavigation}
              />
            </div>
          )}

          {/* FLOATING SELECTED LOCATION DETAIL CARD (Hidden while route preview or active navigation is open) */}
          {selectedLoc && !routePanelOpen && !navigationActive && (
            <div
              className={`pointer-events-none absolute left-3 right-3 z-[430] sm:right-auto sm:w-[368px] ${
                isFullscreen
                  ? 'bottom-[max(12px,env(safe-area-inset-bottom))] lg:bottom-4 lg:left-4'
                  : 'bottom-[72px] lg:bottom-4 lg:left-4'
              }`}
            >
              <FloatingLocationCard
                location={selectedLoc}
                category={selectedCat}
                isFavorite={selectedIsFav}
                savingFavorite={savingFav}
                routeActive={false}
                onClose={() => {
                  setSelectedLoc(null);
                  closeRoutePanel();
                }}
                onPickRoute={(loc) => handleOpenRoute(loc)}
                onToggleFavorite={(loc) => void handleToggleFavorite(loc)}
              />
            </div>
          )}
        </div>
      </div>

      {/* MOBILE BOTTOM SHEET LOCATION LIST (hidden in fullscreen) */}
      {!isFullscreen && (
      <div
        className={`fixed inset-x-0 bottom-0 z-[420] flex flex-col rounded-t-3xl border-t border-[#E7ECF2] bg-white shadow-[0_-12px_32px_rgba(22,58,95,0.16)] transition-all duration-200 lg:hidden ${
          sheetOpen ? 'max-h-[68vh]' : 'max-h-[60px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setSheetOpen((v) => !v)}
          className="flex w-full shrink-0 items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
            <span className="text-sm font-bold text-[#163A5F]">
              {filtered.length} Lokasi Ditemukan
            </span>
          </div>
          {sheetOpen ? (
            <ChevronDown className="h-4 w-4 text-[#8492A6]" />
          ) : (
            <ChevronUp className="h-4 w-4 text-[#8492A6]" />
          )}
        </button>

        {sheetOpen && (
          <div className="divide-y divide-[#F1F5F9] overflow-y-auto px-3 pb-6">
            {filtered.length > 0 ? (
              filtered.map(renderLocationRow)
            ) : (
              <p className="py-6 text-center text-xs text-[#8492A6]">
                Belum ada titik lokasi yang cocok dengan filter ini.
              </p>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
