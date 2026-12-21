import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, RotateCcw, Search } from 'lucide-react';
import { LocationCard } from '../components/locations/LocationCard';
import { INITIAL_CANDIDATES, INITIAL_CATEGORIES, JEPARA_REGIONS } from '../lib/constants';
import { fetchCandidates, fetchCategories, fetchLocations } from '../lib/firestore-service';
import { filterAndSortLocations, paginateItems } from '../utils/gis';
import { getCategoryIconComponent } from '../utils/marker-icons';
import type { Category, LocationCandidate, PlaceLocation } from '../types/gis';

export function LocationsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'kandidat' ? 'kandidat' : 'terpetakan';

  const [locations, setLocations] = useState<PlaceLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES.map((c) => ({ ...c })),
  );
  const [candidates, setCandidates] = useState<LocationCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'terpetakan' | 'kandidat'>(initialTab);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || 'all');
  const [region, setRegion] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<'name-asc' | 'name-desc' | 'newest' | 'rating'>('name-asc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [locs, cats, cands] = await Promise.all([
          fetchLocations({ includeDrafts: false, maxResults: 200 }),
          fetchCategories(),
          fetchCandidates(),
        ]);
        if (!active) return;
        setLocations(locs);
        if (cats.length > 0) setCategories(cats);
        setCandidates(cands);
      } catch (err) {
        console.warn('Gagal memuat daftar lokasi:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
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

  const filteredLocations = useMemo(
    () =>
      filterAndSortLocations(locations, {
        search,
        categoryId,
        region,
        minRating,
        sort,
      }),
    [locations, search, categoryId, region, minRating, sort],
  );

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeCat = categories.find((c) => c.id === categoryId);
    return unmappedCandidates.filter((c) => {
      if (activeCat && c.suggestedCategory.toLowerCase() !== activeCat.name.toLowerCase()) {
        return false;
      }
      if (region !== 'all' && (c.region || '').toLowerCase() !== region.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.suggestedCategory.toLowerCase().includes(q) ||
        (c.region || '').toLowerCase().includes(q)
      );
    });
  }, [unmappedCandidates, search, categoryId, region, categories]);

  const pagedLocations = paginateItems(filteredLocations, page, 12);

  const handleTabChange = (next: 'terpetakan' | 'kandidat') => {
    setTab(next);
    setPage(1);
    setSearchParams(next === 'kandidat' ? { tab: 'kandidat' } : {});
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#163A5F] sm:text-3xl">
            Semua Tempat di Jepara
          </h1>
          <p className="mt-1.5 text-sm text-[#52657A]">
            Direktori multi-kategori wisata, pantai, kuliner, fasilitas publik, landmark, dan akomodasi.
          </p>
        </div>
        <Link
          to="/peta"
          className="inline-flex items-center gap-2 rounded-full bg-[#163A5F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48]"
        >
          <MapPin className="h-3.5 w-3.5" />
          Buka Peta Interaktif
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-2 border-b border-[#E7ECF2]">
        <button
          type="button"
          onClick={() => handleTabChange('terpetakan')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === 'terpetakan'
              ? 'border-[#163A5F] text-[#163A5F]'
              : 'border-transparent text-[#8492A6] hover:text-[#172B40]'
          }`}
        >
          Terpetakan ({locations.length})
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('kandidat')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === 'kandidat'
              ? 'border-[#163A5F] text-[#163A5F]'
              : 'border-transparent text-[#8492A6] hover:text-[#172B40]'
          }`}
        >
          Kandidat Belum Dipetakan ({unmappedCandidates.length})
        </button>
      </div>

      {/* Filters */}
      <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E7ECF2] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama tempat, kategori, alamat..."
            className="w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] py-2 pl-9 pr-3 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:border-[#3978B8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter kategori"
          className="rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
        >
          <option value="all">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={region}
          onChange={(e) => {
            setRegion(e.target.value);
            setPage(1);
          }}
          aria-label="Filter wilayah kecamatan"
          className="rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
        >
          <option value="all">Semua Kecamatan</option>
          {JEPARA_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        {tab === 'terpetakan' ? (
          <div className="flex gap-2">
            <select
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as 'name-asc' | 'name-desc' | 'newest' | 'rating')
              }
              aria-label="Urutkan"
              className="min-w-0 flex-1 rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
            >
              <option value="name-asc">A–Z</option>
              <option value="name-desc">Z–A</option>
              <option value="newest">Terbaru</option>
              <option value="rating">Rating</option>
            </select>
            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Filter rating minimal"
              className="w-24 rounded-xl border border-[#E7ECF2] bg-white px-2.5 py-2 text-xs text-[#172B40] focus:border-[#3978B8] focus:outline-none"
            >
              <option value={0}>Semua ★</option>
              <option value={4}>4+ ★</option>
              <option value={3}>3+ ★</option>
            </select>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryId('all');
              setRegion('all');
              setMinRating(0);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7ECF2] px-3 py-2 text-xs font-semibold text-[#3978B8] hover:bg-[#EAF3FB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : tab === 'terpetakan' ? (
        filteredLocations.length > 0 ? (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {pagedLocations.items.map((loc) => (
                <LocationCard
                  key={loc.id}
                  location={loc}
                  category={catById.get(loc.categoryId)}
                />
              ))}
            </div>
            {pagedLocations.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={pagedLocations.currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#E7ECF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#163A5F] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="px-2 text-xs text-[#52657A]">
                  Halaman {pagedLocations.currentPage} dari {pagedLocations.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagedLocations.currentPage >= pagedLocations.totalPages}
                  onClick={() => setPage((p) => Math.min(pagedLocations.totalPages, p + 1))}
                  className="rounded-lg border border-[#E7ECF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#163A5F] disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-8 rounded-2xl border border-[#E7ECF2] bg-white p-10 text-center">
            <p className="text-base font-bold text-[#172B40]">
              {locations.length === 0
                ? 'Belum Ada Lokasi Terpetakan'
                : 'Tidak Ada Lokasi yang Sesuai'}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#52657A]">
              {locations.length === 0
                ? 'Data lokasi akan tampil setelah administrator memverifikasi titik koordinat melalui peta.'
                : 'Silakan sesuaikan filter pencarian, kategori, kecamatan, atau rating.'}
            </p>
            <button
              type="button"
              onClick={() => handleTabChange('kandidat')}
              className="mt-4 rounded-full bg-[#163A5F] px-5 py-2 text-xs font-semibold text-white"
            >
              Lihat Kandidat Lokasi Awal
            </button>
          </div>
        )
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCandidates.map((cand) => {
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
                    className="inline-flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cand.suggestedCategory}
                  </span>
                  <span className="text-[11px] font-medium text-[#8492A6]">
                    Belum dipetakan
                  </span>
                </div>
                <h3 className="mt-2 text-[15px] font-bold text-[#172B40]">{cand.name}</h3>
                <p className="mt-1 text-xs font-medium text-[#52657A]">
                  {cand.region || 'Kecamatan Jepara'}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#8492A6]">{cand.notes}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
