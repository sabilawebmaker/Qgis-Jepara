import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Database,
  FileEdit,
  Loader2,
  MapPin,
  MessageSquare,
  Star,
  Tags,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchAllReviews,
  fetchAllUsers,
  fetchCandidates,
  fetchCategories,
  fetchLocations,
  seedInitialDatabase,
} from '../../lib/firestore-service';
import type {
  Category,
  LocationCandidate,
  PlaceLocation,
  ReviewRecord,
  UserProfile,
} from '../../types/gis';

export function AdminOverviewPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [locations, setLocations] = useState<PlaceLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [candidates, setCandidates] = useState<LocationCandidate[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [locs, cats, cands, revs, usrs] = await Promise.all([
        fetchLocations({ includeDrafts: true, maxResults: 200 }),
        fetchCategories(),
        fetchCandidates(),
        fetchAllReviews(50).catch(() => []),
        fetchAllUsers(100).catch(() => []),
      ]);
      setLocations(locs);
      setCategories(cats);
      setCandidates(cands);
      setReviews(revs);
      setUsers(usrs);
    } catch (err) {
      console.warn('Gagal memuat ringkasan admin:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSeed = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const res = await seedInitialDatabase({
        uid: user.uid,
        name: profile?.fullName || user.displayName || 'Administrator',
      });
      showToast(
        `Berhasil memuat ${res.categoriesCount} kategori baru dan ${res.candidatesCount} kandidat awal Kabupaten Jepara.`,
        'success',
      );
      await loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memuat data awal.',
        'error',
      );
    } finally {
      setSeeding(false);
    }
  };

  const publishedCount = locations.filter((l) => l.isPublished).length;
  const draftCount = locations.length - publishedCount;
  const unmappedCount = candidates.filter((c) => c.status === 'unmapped').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;

  const byCategoryData = useMemo(() => {
    const counts = new Map<string, { name: string; jumlah: number; color: string }>();
    for (const c of categories) {
      counts.set(c.id, { name: c.name.split(' & ')[0], jumlah: 0, color: c.color });
    }
    for (const loc of locations) {
      const existing = counts.get(loc.categoryId);
      if (existing) existing.jumlah += 1;
    }
    return Array.from(counts.values());
  }, [categories, locations]);

  const byRegionData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const loc of locations) {
      const key = (loc.region || 'Kecamatan Jepara').replace('Kecamatan ', '');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, jumlah]) => ({ name, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 8);
  }, [locations]);

  const incompleteLocations = useMemo(
    () =>
      locations
        .filter((l) => !l.imageUrl || !l.address || !l.description)
        .slice(0, 5),
    [locations],
  );

  const kpis = [
    { label: 'Total Lokasi', value: locations.length, icon: MapPin, color: '#3978B8', bg: '#EAF3FB' },
    { label: 'Total Kategori', value: categories.length, icon: Tags, color: '#7C3AED', bg: '#F3E8FF' },
    { label: 'Total Pengguna', value: users.length, icon: Users, color: '#163A5F', bg: '#E2E8F0' },
    { label: 'Total Ulasan', value: reviews.length, sub: pendingReviewsCount > 0 ? `${pendingReviewsCount} menunggu` : undefined, icon: MessageSquare, color: '#D97706', bg: '#FEF3C7' },
    { label: 'Terpublikasi', value: publishedCount, icon: CheckCircle2, color: '#239B75', bg: '#E8F6F1' },
    { label: 'Draft / Belum Lengkap', value: draftCount, sub: unmappedCount > 0 ? `${unmappedCount} kandidat` : undefined, icon: FileEdit, color: '#64748B', bg: '#F1F5F9' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Overview Dashboard</h1>
          <p className="mt-1 text-sm text-[#52657A]">
            Ringkasan persebaran multi-kategori, ulasan, dan kualitas data SIG Jepara.
          </p>
        </div>
        <button
          type="button"
          disabled={seeding}
          onClick={() => void handleSeed()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E7ECF2] bg-white px-4 py-2 text-xs font-semibold text-[#163A5F] shadow-sm hover:bg-[#EAF3FB] disabled:opacity-50"
        >
          {seeding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5 text-[#3978B8]" />}
          Muat 8 Kategori &amp; Kandidat Awal
        </button>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-[#E7ECF2] bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: item.bg, color: item.color }}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-[#163A5F]">
                {loading ? '—' : item.value}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#52657A]">{item.label}</p>
              {item.sub && (
                <p className="mt-0.5 text-[10px] font-semibold text-[#3978B8]">{item.sub}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* 2 Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
          <h2 className="text-sm font-bold text-[#163A5F]">Sebaran Lokasi per Kategori</h2>
          <div className="mt-4 h-64 w-full">
            {byCategoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#8492A6]">
                Belum ada kategori. Klik tombol muat kategori awal di atas.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategoryData} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#52657A' }} angle={-18} textAnchor="end" interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8492A6' }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" radius={[6, 6, 0, 0]}>
                    {byCategoryData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
          <h2 className="text-sm font-bold text-[#163A5F]">Sebaran Lokasi per Kecamatan</h2>
          <div className="mt-4 h-64 w-full">
            {byRegionData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#8492A6]">
                Tambahkan lokasi terpetakan untuk melihat grafik per kecamatan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byRegionData} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#52657A' }} angle={-18} textAnchor="end" interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8492A6' }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" fill="#3978B8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 3 Tables */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Table 1: Lokasi Terbaru */}
        <section className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#163A5F]">Lokasi Terbaru</h2>
            <Link to="/admin/lokasi" className="text-xs font-semibold text-[#3978B8] hover:underline">
              Semua
            </Link>
          </div>
          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {locations.slice(0, 5).map((loc) => (
              <Link
                key={loc.id}
                to={`/admin/edit/${loc.id}`}
                className="flex items-center justify-between gap-2 py-2.5 text-xs hover:text-[#3978B8]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#172B40]">{loc.name}</p>
                  <p className="truncate text-[11px] text-[#8492A6]">
                    {loc.categoryName} · {loc.region}
                  </p>
                </div>
                <span className={`shrink-0 font-semibold ${loc.isPublished ? 'text-[#239B75]' : 'text-[#8492A6]'}`}>
                  {loc.isPublished ? 'Publik' : 'Draft'}
                </span>
              </Link>
            ))}
            {locations.length === 0 && (
              <p className="py-6 text-center text-xs text-[#8492A6]">Belum ada lokasi terpetakan.</p>
            )}
          </div>
        </section>

        {/* Table 2: Lokasi Belum Lengkap */}
        <section className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#163A5F]">Lokasi Belum Lengkap</h2>
            <span className="text-[11px] font-medium text-[#8492A6]">
              {incompleteLocations.length} item
            </span>
          </div>
          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {incompleteLocations.map((loc) => {
              const missing = [
                !loc.imageUrl ? 'foto' : '',
                !loc.address ? 'alamat' : '',
                !loc.description ? 'deskripsi' : '',
              ].filter(Boolean);
              return (
                <Link
                  key={loc.id}
                  to={`/admin/edit/${loc.id}`}
                  className="block py-2.5 text-xs hover:bg-[#F7F9FC]"
                >
                  <p className="truncate font-semibold text-[#172B40]">{loc.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#DC5555]">
                    Kurang: {missing.join(', ')}
                  </p>
                </Link>
              );
            })}
            {incompleteLocations.length === 0 && (
              <p className="py-6 text-center text-xs text-[#8492A6]">
                Semua lokasi yang ada sudah memiliki data utama lengkap.
              </p>
            )}
          </div>
        </section>

        {/* Table 3: Ulasan Terbaru */}
        <section className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#163A5F]">Ulasan Terbaru</h2>
            <Link to="/admin/ulasan" className="text-xs font-semibold text-[#3978B8] hover:underline">
              Moderasi
            </Link>
          </div>
          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {reviews.slice(0, 5).map((rev) => (
              <div key={rev.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold text-[#172B40]">{rev.locationName}</p>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#D97706]">
                    <Star className="h-3 w-3 fill-current" />
                    {rev.rating}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-[#52657A]">{rev.comment}</p>
                <p className="mt-0.5 text-[10px] font-medium text-[#8492A6]">
                  {rev.userName} · {rev.status === 'pending' ? 'Menunggu' : rev.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                </p>
              </div>
            ))}
            {reviews.length === 0 && (
              <p className="py-6 text-center text-xs text-[#8492A6]">Belum ada ulasan masuk.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
