import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Grid2x2,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { FloatingLocationCard } from '../components/map/FloatingLocationCard';
import { JeparaMap } from '../components/map/JeparaMap';
import { LocationCard } from '../components/locations/LocationCard';
import { LocationImage } from '../components/ui/LocationImage';
import { MarkerPinIcon } from '../components/ui/MarkerPinIcon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  HERO_IMAGE_URL,
  INITIAL_CANDIDATES,
  INITIAL_CATEGORIES,
  JEPARA_CENTER,
} from '../lib/constants';
import {
  fetchCandidates,
  fetchCategories,
  fetchLocations,
  fetchUserFavorites,
  toggleFavorite,
} from '../lib/firestore-service';
import { inferMarkerIconFromText } from '../lib/marker-catalog';
import { filterAndSortLocations, formatRatingText } from '../utils/gis';
import { getCategoryIconComponent } from '../utils/marker-icons';
import type { Category, LocationCandidate, PlaceLocation } from '../types/gis';

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [locations, setLocations] = useState<PlaceLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES.map((c) => ({ ...c })),
  );
  const [candidates, setCandidates] = useState<LocationCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [savingFav, setSavingFav] = useState(false);

  // Hero autocomplete search
  const [heroQuery, setHeroQuery] = useState('');
  const [heroDropdownOpen, setHeroDropdownOpen] = useState(false);
  const heroSearchRef = useRef<HTMLDivElement | null>(null);

  // Embedded split discovery map state
  const [mapQuery, setMapQuery] = useState('');
  const [mapCategoryId, setMapCategoryId] = useState('all');
  const [hiddenIconKeys, setHiddenIconKeys] = useState<Set<string>>(new Set());
  const [selectedLoc, setSelectedLoc] = useState<PlaceLocation | null>(null);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  // Lock scroll & support Escape when HomePage map is fullscreen
  useEffect(() => {
    if (!isMapFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMapFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMapFullscreen]);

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

  const handleToggleFavorite = async (loc: PlaceLocation) => {
    if (!user) {
      showToast('Silakan login terlebih dahulu untuk menyimpan lokasi favorit.', 'info');
      navigate('/login');
      return;
    }
    setSavingFav(true);
    try {
      const savedNow = await toggleFavorite(user.uid, loc, favoriteIds.has(loc.id));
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

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [locs, cats, cands] = await Promise.all([
          fetchLocations({ includeDrafts: false, maxResults: 100 }),
          fetchCategories(),
          fetchCandidates(),
        ]);
        if (!active) return;
        setLocations(locs);
        if (cats.length > 0) setCategories(cats);
        setCandidates(cands);
      } catch (err) {
        console.warn('Data awal beranda gagal dimuat:', err);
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
    const onOutside = (e: MouseEvent) => {
      if (heroSearchRef.current && !heroSearchRef.current.contains(e.target as Node)) {
        setHeroDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const catById = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const unmappedCandidates = useMemo(
    () =>
      candidates.length > 0
        ? candidates.filter((c) => c.status === 'unmapped')
        : INITIAL_CANDIDATES.map((c) => ({ ...c })),
    [candidates],
  );

  // Hero autocomplete matches
  const heroSuggestions = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (!q) return { cats: [], locs: [], cands: [] };
    return {
      cats: categories
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 3),
      locs: locations
        .filter(
          (l) =>
            l.name.toLowerCase().includes(q) ||
            l.address.toLowerCase().includes(q) ||
            l.region.toLowerCase().includes(q),
        )
        .slice(0, 4),
      cands: unmappedCandidates
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.suggestedCategory.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [heroQuery, categories, locations, unmappedCandidates]);

  const hasHeroSuggestions =
    heroSuggestions.cats.length > 0 ||
    heroSuggestions.locs.length > 0 ||
    heroSuggestions.cands.length > 0;

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHeroDropdownOpen(false);
    const trimmed = heroQuery.trim();
    if (trimmed) {
      navigate(`/peta?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/peta');
    }
  };

  // Embedded discovery map filtered locations
  const filteredMapLocations = useMemo(
    () =>
      filterAndSortLocations(locations, {
        search: mapQuery,
        categoryId: mapCategoryId,
        sort: 'name-asc',
      }),
    [locations, mapQuery, mapCategoryId],
  );

  const visibleSidebarLocations = useMemo(() => {
    if (hiddenIconKeys.size === 0) return filteredMapLocations;
    return filteredMapLocations.filter((loc) => {
      const iconKey =
        loc.markerIcon ||
        inferMarkerIconFromText(loc.name, loc.categoryName, loc.description);
      return !hiddenIconKeys.has(iconKey);
    });
  }, [filteredMapLocations, hiddenIconKeys]);

  const handleToggleLegendIcon = (iconKey: string) => {
    setHiddenIconKeys((prev) => {
      const next = new Set(prev);
      if (next.has(iconKey)) next.delete(iconKey);
      else next.add(iconKey);
      return next;
    });
  };

  const filteredPreviewCandidates = useMemo(() => {
    const q = mapQuery.trim().toLowerCase();
    const activeCat = categories.find((c) => c.id === mapCategoryId);
    return unmappedCandidates
      .filter((c) => {
        if (activeCat && c.suggestedCategory.toLowerCase() !== activeCat.name.toLowerCase()) {
          return false;
        }
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.suggestedCategory.toLowerCase().includes(q) ||
          (c.region || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [unmappedCandidates, mapQuery, mapCategoryId, categories]);

  // Statistics
  const totalTracked = locations.length + unmappedCandidates.length;
  const wisataCount = locations.filter(
    (l) =>
      l.categoryName.toLowerCase().includes('wisata') ||
      l.categoryName.toLowerCase().includes('pantai') ||
      l.categoryName.toLowerCase().includes('landmark'),
  ).length;
  const candidateWisataCount = unmappedCandidates.filter(
    (c) =>
      c.suggestedCategory.toLowerCase().includes('wisata') ||
      c.suggestedCategory.toLowerCase().includes('pantai') ||
      c.suggestedCategory.toLowerCase().includes('landmark'),
  ).length;
  const mappedPct =
    totalTracked > 0 ? Math.round((locations.length / totalTracked) * 100) : 0;

  const latestLocations = useMemo(() => {
    const featured = locations.filter((l) => l.isFeatured);
    return (featured.length >= 3 ? featured : locations).slice(0, 6);
  }, [locations]);

  const selectedCat = selectedLoc ? catById.get(selectedLoc.categoryId) : undefined;

  return (
    <div className="bg-[#F7F9FC]">
      {/* HERO SECTION — Atmospheric light coastal hero matching reference */}
      <section className="relative overflow-hidden border-b border-[#E7ECF2] bg-white">
        {/* Background coastal image with soft light scrim on left */}
        <div className="pointer-events-none absolute inset-0">
          <img
            src={HERO_IMAGE_URL}
            alt=""
            className="h-full w-full object-cover object-right opacity-90"
          />
          <div
            className="absolute inset-0 hidden sm:block"
            style={{
              backgroundImage:
                'linear-gradient(90deg, rgba(247,249,252,0.97) 0%, rgba(247,249,252,0.92) 42%, rgba(247,249,252,0.58) 68%, rgba(234,243,251,0.16) 100%)',
            }}
          />
          <div className="absolute inset-0 bg-[#F7F9FC]/85 sm:hidden" />
          <div
            className="absolute inset-x-0 bottom-0 h-24"
            style={{
              background: 'linear-gradient(180deg, rgba(247,249,252,0) 0%, #F7F9FC 100%)',
            }}
          />
        </div>

        <div className="relative mx-auto max-w-[1320px] px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-14 lg:pt-16">
          <div className="max-w-2xl">
            <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#163A5F] sm:text-[48px] lg:text-[54px]">
              Jelajahi Jepara,
              <br />
              Temukan Tempat Favoritmu.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#3F5368] sm:text-base">
              Temukan destinasi wisata, kuliner, pantai, fasilitas publik, dan berbagai
              tempat menarik di Kabupaten Jepara melalui peta interaktif.
            </p>

            {/* Large Rounded Autocomplete Search Bar */}
            <div ref={heroSearchRef} className="relative mt-6 max-w-xl">
              <form
                onSubmit={handleHeroSubmit}
                className="flex items-center rounded-full border border-[#E7ECF2] bg-white p-1.5 pl-4 shadow-[0_12px_32px_-12px_rgba(22,58,95,0.18)] transition-shadow focus-within:border-[#3978B8] focus-within:ring-4 focus-within:ring-[#3978B8]/15"
              >
                <Search className="h-4 w-4 shrink-0 text-[#8492A6]" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => {
                    setHeroQuery(e.target.value);
                    setHeroDropdownOpen(true);
                  }}
                  onFocus={() => setHeroDropdownOpen(true)}
                  placeholder="Cari tempat, destinasi, pantai, atau kuliner..."
                  aria-label="Cari tempat di Kabupaten Jepara"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:outline-none"
                />
                {heroQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setHeroQuery('')}
                    className="mr-1 rounded-full p-1 text-[#8492A6] hover:bg-[#F7F9FC] hover:text-[#172B40]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Cari lokasi"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#163A5F] text-white transition-colors hover:bg-[#102c48]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {heroDropdownOpen && heroQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-[58px] z-[450] overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white p-2 shadow-xl">
                  {!hasHeroSuggestions ? (
                    <p className="px-3 py-3 text-xs text-[#8492A6]">
                      Tidak ada saran langsung untuk &ldquo;{heroQuery.trim()}&rdquo;. Tekan Enter untuk mencari di peta.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {heroSuggestions.cats.map((cat) => {
                        const Icon = getCategoryIconComponent(cat.icon);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setHeroDropdownOpen(false);
                              navigate(`/peta?category=${encodeURIComponent(cat.id)}`);
                            }}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F7F9FC]"
                          >
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: cat.color }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-[#172B40]">{cat.name}</p>
                              <p className="text-[11px] text-[#8492A6]">Kategori</p>
                            </div>
                          </button>
                        );
                      })}
                      {heroSuggestions.locs.map((loc) => {
                        const c = catById.get(loc.categoryId);
                        return (
                          <button
                            key={loc.id}
                            type="button"
                            onClick={() => {
                              setHeroDropdownOpen(false);
                              navigate(`/peta?focus=${encodeURIComponent(loc.id)}`);
                            }}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F7F9FC]"
                          >
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: c?.color || '#3978B8' }}
                            >
                              <MapPin className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-[#172B40]">{loc.name}</p>
                              <p className="truncate text-[11px] text-[#8492A6]">
                                {loc.categoryName} · {loc.region}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                      {heroSuggestions.cands.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            setHeroDropdownOpen(false);
                            navigate(`/kuliner?tab=kandidat&q=${encodeURIComponent(cand.name)}`);
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F7F9FC]"
                        >
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3FB] text-[#3978B8]">
                            <MapPin className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#172B40]">{cand.name}</p>
                            <p className="truncate text-[11px] text-[#8492A6]">
                              {cand.suggestedCategory} · Kandidat belum dipetakan
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Hero Secondary Links */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/peta"
                className="inline-flex items-center gap-2 rounded-full bg-[#163A5F] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#102c48]"
              >
                <MapIcon className="h-4 w-4" />
                Jelajahi Peta
              </Link>
              <Link
                to="/kuliner"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E7ECF2] bg-white/95 px-5 py-2.5 text-sm font-semibold text-[#163A5F] shadow-sm transition-colors hover:bg-[#EAF3FB]"
              >
                Lihat Semua Tempat
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* 4 White Floating Stat Cards matching reference */}
          <div className="mt-8 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="flex items-center gap-3 rounded-2xl border border-[#E7ECF2]/80 bg-white/95 px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(22,58,95,0.14)] backdrop-blur-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FB] text-[#1E88E5]">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-lg font-bold leading-none tabular-nums text-[#163A5F]">
                  {loading ? '—' : totalTracked}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-[#8492A6]">Total Lokasi</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#E7ECF2]/80 bg-white/95 px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(22,58,95,0.14)] backdrop-blur-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FB] text-[#3978B8]">
                <Grid2x2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-lg font-bold leading-none tabular-nums text-[#163A5F]">
                  {categories.length}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-[#8492A6]">Kategori</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#E7ECF2]/80 bg-white/95 px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(22,58,95,0.14)] backdrop-blur-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D97706]">
                <Star className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-lg font-bold leading-none tabular-nums text-[#163A5F]">
                  {loading ? '—' : wisataCount + candidateWisataCount}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-[#8492A6]">
                  Destinasi Wisata
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#E7ECF2]/80 bg-white/95 px-4 py-3.5 shadow-[0_8px_24px_-12px_rgba(22,58,95,0.14)] backdrop-blur-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F6F1] text-[#239B75]">
                <MapIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-lg font-bold leading-none tabular-nums text-[#163A5F]">
                  {loading ? '—' : `${mappedPct}%`}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-[#8492A6]">Terpetakan</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EMBEDDED SPLIT DISCOVERY MAP — 3D MapLibre + Scrollable Icon Legend */}
      <section className="mx-auto -mt-4 max-w-[1320px] px-4 pb-12 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[22px] border border-[#E7ECF2] bg-white shadow-[0_18px_48px_-24px_rgba(22,58,95,0.22)]">
          <div className="lg:grid lg:grid-cols-[360px_1fr]">
          {/* Left Panel: Jelajahi Tempat */}
          <div className="flex flex-col border-b border-[#E7ECF2] bg-white lg:border-b-0 lg:border-r">
            <div className="border-b border-[#F1F5F9] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#163A5F]">
                  <MapIcon className="h-4 w-4 text-[#163A5F]" />
                  Jelajahi Tempat
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMapQuery('');
                    setMapCategoryId('all');
                    setHiddenIconKeys(new Set());
                    setSelectedLoc(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3978B8] hover:text-[#163A5F]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filter
                </button>
              </div>

              <div className="relative mt-3.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Cari lokasi..."
                  aria-label="Filter lokasi pada peta beranda"
                  className="w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] py-2 pl-9 pr-3 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Category Chips */}
              <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setMapCategoryId('all')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    mapCategoryId === 'all'
                      ? 'bg-[#163A5F] text-white'
                      : 'bg-[#F1F5F9] text-[#52657A] hover:bg-[#EAF3FB] hover:text-[#163A5F]'
                  }`}
                >
                  Semua
                </button>
                {categories.slice(0, 6).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setMapCategoryId(cat.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mapCategoryId === cat.id
                        ? 'bg-[#163A5F] text-white'
                        : 'bg-[#F1F5F9] text-[#52657A] hover:bg-[#EAF3FB] hover:text-[#163A5F]'
                    }`}
                  >
                    {cat.name.split(' & ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Scrollable List */}
            <div className="max-h-[420px] flex-1 divide-y divide-[#F1F5F9] overflow-y-auto p-2.5 lg:max-h-[450px]">
              {loading ? (
                <div className="space-y-2.5 p-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-20 animate-pulse rounded-xl bg-[#F1F5F9]" />
                  ))}
                </div>
              ) : visibleSidebarLocations.length > 0 ? (
                <>
                  {visibleSidebarLocations.slice(0, 12).map((loc) => {
                    const cat = catById.get(loc.categoryId);
                    const Icon = getCategoryIconComponent(cat?.icon);
                    const color = cat?.color || '#3978B8';
                    const isSelected = selectedLoc?.id === loc.id;
                    const hasRating = loc.rating !== null && loc.rating > 0;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => setSelectedLoc(loc)}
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
                          <span className="absolute right-1 top-1 drop-shadow-sm">
                            <MarkerPinIcon
                              iconKey={
                                loc.markerIcon ||
                                inferMarkerIconFromText(loc.name, loc.categoryName, loc.description)
                              }
                              color={loc.markerColor || undefined}
                              size={20}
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
                            {loc.categoryName}
                          </span>
                          <div className="mt-1.5 flex items-center gap-1 text-[11px]">
                            <Star
                              className={`h-3 w-3 ${
                                hasRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
                              }`}
                            />
                            <span className={hasRating ? 'font-semibold text-[#172B40]' : 'text-[#8492A6]'}>
                              {formatRatingText(loc.rating, loc.ratingCount)}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#8492A6]" />
                      </button>
                    );
                  })}
                  {filteredMapLocations.length < 5 && filteredPreviewCandidates.length > 0 && (
                    <div className="pt-3">
                      <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8492A6]">
                        Menunggu Verifikasi Titik
                      </p>
                      {filteredPreviewCandidates.slice(0, 4).map((cand) => {
                        const cat = categories.find(
                          (c) => c.name.toLowerCase() === cand.suggestedCategory.toLowerCase(),
                        );
                        const Icon = getCategoryIconComponent(cat?.icon);
                        const color = cat?.color || '#3978B8';
                        return (
                          <Link
                            key={cand.id}
                            to={`/kuliner?tab=kandidat&q=${encodeURIComponent(cand.name)}`}
                            className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#F7F9FC]"
                          >
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: color }}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-[#172B40]">
                                {cand.name}
                              </p>
                              <p className="truncate text-[11px] text-[#8492A6]">
                                {cand.suggestedCategory} · Belum dipetakan
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-[#8492A6]" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2 p-2">
                  <div className="rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs leading-relaxed text-[#52657A]">
                    {locations.length === 0
                      ? 'Belum ada titik koordinat terverifikasi di peta. Berikut daftar kandidat lokasi yang menunggu verifikasi administrator.'
                      : 'Tidak ada lokasi terpetakan yang cocok dengan filter ini.'}
                  </div>
                  {filteredPreviewCandidates.map((cand) => {
                    const cat = categories.find(
                      (c) => c.name.toLowerCase() === cand.suggestedCategory.toLowerCase(),
                    );
                    const Icon = getCategoryIconComponent(cat?.icon);
                    const color = cat?.color || '#3978B8';
                    return (
                      <Link
                        key={cand.id}
                        to={`/kuliner?tab=kandidat&q=${encodeURIComponent(cand.name)}`}
                        className="flex items-center gap-3 rounded-xl border border-[#F1F5F9] p-2.5 transition-colors hover:bg-[#F7F9FC]"
                      >
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: color }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#172B40]">
                            {cand.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#8492A6]">
                            {cand.suggestedCategory} · {cand.region || 'Kecamatan Jepara'}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium text-[#3978B8]">
                            Menunggu verifikasi titik
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#8492A6]" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-[#F1F5F9] p-3">
              <Link
                to="/peta"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EAF3FB] py-2.5 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#d8e9f8]"
              >
                Buka Peta Layar Penuh
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Panel: Colorful MapLibre 3D Map + Expandable Fullscreen Experience */}
          <div
            className={
              isMapFullscreen
                ? 'fixed inset-0 z-[900] h-[100dvh] w-screen bg-[#CBE5F5]'
                : 'relative h-[480px] lg:h-full lg:min-h-[600px]'
            }
          >
            <JeparaMap
              locations={filteredMapLocations}
              categories={categories}
              center={[JEPARA_CENTER.latitude, JEPARA_CENTER.longitude]}
              zoom={JEPARA_CENTER.zoom}
              selectedId={selectedLoc?.id ?? null}
              activeCategoryFilter={mapCategoryId}
              onCategoryFilterChange={(catId) => {
                setMapCategoryId(catId);
                setSelectedLoc(null);
              }}
              onSelectLocation={(loc) => setSelectedLoc(loc)}
              hiddenIconKeys={hiddenIconKeys}
              onToggleLegendIcon={handleToggleLegendIcon}
              onResetLegendIcons={() => setHiddenIconKeys(new Set())}
              showControls
              showLegend={!isMapFullscreen}
              legendBottomOffsetClass={
                selectedLoc
                  ? 'bottom-[184px] justify-center lg:bottom-3 lg:left-[388px] lg:right-12 lg:justify-center'
                  : 'bottom-3 justify-center'
              }
              controlsTopClass={
                isMapFullscreen
                  ? 'right-3 top-[116px] lg:top-[76px]'
                  : 'right-3 top-3'
              }
              isFullscreen={isMapFullscreen}
              onToggleFullscreen={() => setIsMapFullscreen((v) => !v)}
              heightClass="h-full"
              testId="home-preview-map"
            />

            {/* Fullscreen Top Search + Category Bar */}
            {isMapFullscreen && (
              <div className="pointer-events-none absolute left-3 right-3 top-3 z-[410] space-y-2 pt-[env(safe-area-inset-top)] lg:flex lg:items-center lg:gap-2.5 lg:space-y-0">
                <div className="pointer-events-auto flex items-center gap-2 lg:w-[400px] lg:shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsMapFullscreen(false)}
                    aria-label="Kembali dari layar penuh"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#DCE5EF] bg-white/95 px-3 text-xs font-semibold text-[#163A5F] shadow-lg backdrop-blur-sm transition-colors hover:bg-[#EAF3FB]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span className="hidden sm:inline">Kembali</span>
                  </button>
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#DCE5EF] bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-sm">
                    <Search className="h-4 w-4 shrink-0 text-[#8492A6]" />
                    <input
                      type="text"
                      value={mapQuery}
                      onChange={(e) => setMapQuery(e.target.value)}
                      placeholder="Cari tempat di Jepara..."
                      aria-label="Cari tempat di peta layar penuh"
                      className="min-w-0 flex-1 bg-transparent text-sm text-[#172B40] placeholder:text-[#8492A6] focus:outline-none"
                    />
                    {mapQuery && (
                      <button
                        type="button"
                        aria-label="Hapus pencarian"
                        onClick={() => setMapQuery('')}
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
                    onClick={() => setMapCategoryId('all')}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
                      mapCategoryId === 'all'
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
                      onClick={() => setMapCategoryId(cat.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
                        mapCategoryId === cat.id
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

            {/* Floating Location Detail Card over Map (never collides with Legend) */}
            {selectedLoc && (
              <div
                className={`pointer-events-none absolute left-3 right-3 z-[430] sm:right-auto sm:w-[368px] ${
                  isMapFullscreen
                    ? 'bottom-[max(12px,env(safe-area-inset-bottom))] lg:bottom-4 lg:left-4'
                    : 'bottom-3 lg:bottom-4 lg:left-4'
                }`}
              >
                <FloatingLocationCard
                  location={selectedLoc}
                  category={selectedCat}
                  isFavorite={favoriteIds.has(selectedLoc.id)}
                  savingFavorite={savingFav}
                  onClose={() => setSelectedLoc(null)}
                  onPickRoute={(loc) => {
                    navigate(
                      `/peta?focus=${encodeURIComponent(loc.id)}&route=1${
                        isMapFullscreen ? '&fullscreen=1' : ''
                      }`,
                    );
                  }}
                  onToggleFavorite={(loc) => void handleToggleFavorite(loc)}
                />
              </div>
            )}
          </div>
          </div>
        </div>
      </section>

      {/* CATEGORY GRID */}
      <section className="border-t border-[#E7ECF2] bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#163A5F] sm:text-[28px]">
                Jelajahi Berdasarkan Kategori
              </h2>
              <p className="mt-1.5 text-sm text-[#52657A]">
                Temukan ragam destinasi, layanan publik, hingga kuliner lokal Kabupaten Jepara.
              </p>
            </div>
            <Link
              to="/peta"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#3978B8] hover:text-[#163A5F]"
            >
              Semua di Peta
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {categories.map((cat) => {
              const Icon = getCategoryIconComponent(cat.icon);
              const countMapped = locations.filter((l) => l.categoryId === cat.id).length;
              return (
                <Link
                  key={cat.id}
                  to={`/peta?category=${encodeURIComponent(cat.id)}`}
                  className="group flex flex-col rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC]/60 p-4 transition-all hover:border-[#3978B8]/40 hover:bg-white hover:shadow-md sm:p-5"
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm transition-transform group-hover:scale-105"
                    style={{ backgroundColor: cat.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3.5 text-sm font-bold text-[#172B40] sm:text-[15px]">
                    {cat.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#52657A]">
                    {cat.description}
                  </p>
                  <p className="mt-auto pt-3 text-[11px] font-semibold text-[#3978B8]">
                    {countMapped > 0 ? `${countMapped} lokasi terpetakan` : 'Jelajahi kategori →'}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* POPULAR / LATEST LOCATIONS */}
      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#163A5F] sm:text-[28px]">
              {latestLocations.length > 0 ? 'Lokasi Terbaru & Pilihan' : 'Kandidat Lokasi Awal Jepara'}
            </h2>
            <p className="mt-1.5 text-sm text-[#52657A]">
              {latestLocations.length > 0
                ? 'Titik lokasi terverifikasi yang siap dijelajahi di Kabupaten Jepara.'
                : 'Daftar awal yang akan tampil di peta setelah titik koordinatnya diverifikasi administrator.'}
            </p>
          </div>
          <Link
            to={latestLocations.length > 0 ? '/kuliner' : '/kuliner?tab=kandidat'}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#3978B8] hover:text-[#163A5F]"
          >
            Lihat Selengkapnya
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {latestLocations.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latestLocations.map((loc) => (
              <LocationCard
                key={loc.id}
                location={loc}
                category={catById.get(loc.categoryId)}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {unmappedCandidates.slice(0, 8).map((cand) => {
              const cat = categories.find(
                (c) => c.name.toLowerCase() === cand.suggestedCategory.toLowerCase(),
              );
              const Icon = getCategoryIconComponent(cat?.icon);
              const color = cat?.color || '#3978B8';
              return (
                <div
                  key={cand.id}
                  className="flex flex-col rounded-2xl border border-[#E7ECF2] bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                      style={{ color }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {cand.suggestedCategory}
                    </span>
                    <span className="text-[10px] font-medium text-[#8492A6]">
                      Belum dipetakan
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-[#172B40]">{cand.name}</h3>
                  <p className="mt-1 text-xs text-[#52657A]">{cand.region || 'Kecamatan Jepara'}</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#8492A6]">{cand.notes}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
