import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Heart,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Send,
  Star,
} from 'lucide-react';
import { JeparaMap } from '../components/map/JeparaMap';
import { LocationImage } from '../components/ui/LocationImage';
import { MarkerPinIcon } from '../components/ui/MarkerPinIcon';
import { getMarkerDef, inferMarkerIconFromText } from '../lib/marker-catalog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { INITIAL_CATEGORIES } from '../lib/constants';
import {
  fetchCategories,
  fetchLocationBySlug,
  fetchLocationReviews,
  fetchUserFavorites,
  submitReview,
  toggleFavorite,
} from '../lib/firestore-service';
import { buildGoogleMapsUrl, formatCoord, formatRatingText } from '../utils/gis';
import { getCategoryIconComponent } from '../utils/marker-icons';
import type { Category, PlaceLocation, ReviewRecord } from '../types/gis';

export function LocationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [location, setLocation] = useState<PlaceLocation | null>(null);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES.map((c) => ({ ...c })),
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingFav, setSavingFav] = useState(false);

  // Review form
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!slug) return;
      setLoading(true);
      try {
        const [loc, cats] = await Promise.all([
          fetchLocationBySlug(slug),
          fetchCategories(),
        ]);
        if (!active) return;
        setLocation(loc);
        if (cats.length > 0) setCategories(cats);
        if (loc) {
          const revs = await fetchLocationReviews(loc.id).catch(() => []);
          if (active) setReviews(revs);
        }
      } catch (err) {
        console.warn('Gagal memuat detail lokasi:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    let active = true;
    if (!user || !location) {
      setIsFavorite(false);
      return;
    }
    fetchUserFavorites(user.uid)
      .then((favs) => {
        if (active) setIsFavorite(favs.some((f) => f.locationId === location.id));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, location]);

  const handleToggleFav = async () => {
    if (!location) return;
    if (!user) {
      showToast('Silakan login untuk menyimpan lokasi ke daftar favorit.', 'info');
      navigate('/login');
      return;
    }
    setSavingFav(true);
    try {
      const saved = await toggleFavorite(user.uid, location, isFavorite);
      setIsFavorite(saved);
      showToast(
        saved ? `"${location.name}" disimpan ke favorit.` : `"${location.name}" dihapus dari favorit.`,
        'success',
      );
    } catch {
      showToast('Gagal memperbarui favorit.', 'error');
    } finally {
      setSavingFav(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location || !user) return;
    const trimmed = commentInput.trim();
    if (trimmed.length < 5) {
      showToast('Ulasan minimal 5 karakter.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitReview({
        userId: user.uid,
        userName: profile?.fullName || user.displayName || 'Pengguna',
        locationId: location.id,
        locationName: location.name,
        rating: ratingInput,
        comment: trimmed,
      });
      setCommentInput('');
      setRatingInput(5);
      setReviewSubmitted(true);
      showToast('Ulasan berhasil dikirim dan menunggu moderasi administrator.', 'success');
    } catch {
      showToast('Gagal mengirim ulasan.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1160px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-80 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!location) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#163A5F]">Lokasi Tidak Ditemukan</h1>
        <p className="mt-2 text-sm text-[#52657A]">
          Data tempat yang Anda cari belum dipublikasikan atau sudah dipindahkan.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/peta"
            className="rounded-full bg-[#163A5F] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Kembali ke Peta
          </Link>
          <Link
            to="/"
            className="rounded-full border border-[#E7ECF2] bg-white px-5 py-2.5 text-sm font-semibold text-[#163A5F]"
          >
            Beranda
          </Link>
        </div>
      </div>
    );
  }

  const category = categories.find((c) => c.id === location.categoryId);
  const CatIcon = getCategoryIconComponent(category?.icon);
  const catColor = category?.color || '#3978B8';
  const resolvedIconKey =
    location.markerIcon ||
    inferMarkerIconFromText(location.name, location.categoryName, location.description);
  const markerDef = getMarkerDef(resolvedIconKey);

  // Compute display rating from verified location rating OR approved user reviews
  const avgReviewRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : null;
  const displayRating = location.rating ?? avgReviewRating;
  const displayCount = location.rating ? location.ratingCount : reviews.length;

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[#8492A6]">
        <Link to="/" className="hover:text-[#163A5F]">Beranda</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/kuliner" className="hover:text-[#163A5F]">Semua Tempat</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-medium text-[#172B40]">{location.name}</span>
      </nav>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Hero Photo */}
          <div className="overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white">
            <div className="aspect-[16/9] w-full bg-[#EAF3FB]">
              <LocationImage
                src={location.imageUrl}
                alt={location.name}
                category={category?.name || location.categoryName}
                categoryIcon={category?.icon}
                categoryColor={catColor}
                className="h-full w-full"
              />
            </div>

            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: `${catColor}18`, color: catColor }}
                    >
                      <CatIcon className="h-3.5 w-3.5" />
                      {location.categoryName}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E7ECF2] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#163A5F]"
                      title={markerDef.description}
                    >
                      <MarkerPinIcon
                        iconKey={resolvedIconKey}
                        color={location.markerColor || undefined}
                        size={18}
                      />
                      {markerDef.label}
                    </span>
                  </div>
                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#163A5F] sm:text-3xl">
                    {location.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <Star
                        className={`h-4 w-4 ${
                          displayRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'
                        }`}
                      />
                      <span className={displayRating ? 'font-semibold text-[#172B40]' : 'text-[#8492A6]'}>
                        {formatRatingText(displayRating, displayCount)}
                      </span>
                    </span>
                    <span className="text-[#CBD5E1]">·</span>
                    <span className="text-[#52657A]">{location.region || 'Kecamatan Jepara'}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={savingFav}
                  onClick={() => void handleToggleFav()}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    isFavorite
                      ? 'border-[#DC5555]/30 bg-[#DC5555]/10 text-[#DC5555]'
                      : 'border-[#E7ECF2] bg-white text-[#163A5F] hover:bg-[#EAF3FB]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                  {isFavorite ? 'Tersimpan' : 'Simpan Favorit'}
                </button>
              </div>

              {location.description && (
                <div className="mt-5 border-t border-[#F1F5F9] pt-5">
                  <h2 className="text-sm font-bold text-[#163A5F]">Deskripsi Lokasi</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#52657A]">
                    {location.description}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Reviews Section */}
          <section className="rounded-2xl border border-[#E7ECF2] bg-white p-5 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#163A5F]">
                <MessageSquare className="h-4 w-4 text-[#3978B8]" />
                Ulasan Pengunjung ({reviews.length})
              </h2>
            </div>

            {user ? (
              <form
                onSubmit={handleSubmitReview}
                className="mt-4 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4"
              >
                <p className="text-xs font-semibold text-[#163A5F]">Tulis Ulasan Anda</p>
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingInput(star)}
                      aria-label={`Beri rating ${star} bintang`}
                      className="p-0.5 transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= ratingInput
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-[#CBD5E1]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-semibold text-[#52657A]">
                    {ratingInput}/5
                  </span>
                </div>
                <textarea
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  rows={3}
                  placeholder="Bagikan pengalaman Anda mengunjungi lokasi ini..."
                  className="mt-3 w-full rounded-xl border border-[#E7ECF2] bg-white px-3.5 py-2.5 text-sm text-[#172B40] placeholder:text-[#8492A6] focus:border-[#3978B8] focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[#8492A6]">
                    Ulasan akan tampil setelah disetujui administrator.
                  </p>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#163A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102c48] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
                  </button>
                </div>
                {reviewSubmitted && (
                  <p className="mt-2 text-xs font-medium text-[#239B75]">
                    Terima kasih! Ulasan Anda sedang menunggu moderasi administrator.
                  </p>
                )}
              </form>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4">
                <p className="text-xs text-[#52657A]">
                  Masuk dengan akun Anda untuk menulis ulasan dan memberi rating.
                </p>
                <Link
                  to="/login"
                  className="rounded-full bg-[#163A5F] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Login untuk Mengulas
                </Link>
              </div>
            )}

            <div className="mt-5 divide-y divide-[#F1F5F9]">
              {reviews.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8492A6]">
                  Belum ada ulasan terpublikasi untuk lokasi ini.
                </p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="py-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#172B40]">{rev.userName}</p>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-[#F59E0B] text-[#F59E0B]'
                                : 'text-[#CBD5E1]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#52657A]">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Info Sidebar */}
        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-[#E7ECF2] bg-white p-5">
            <h2 className="text-sm font-bold text-[#163A5F]">Informasi Lokasi</h2>
            <dl className="mt-4 space-y-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#3978B8]" />
                <div>
                  <dt className="font-semibold text-[#172B40]">Alamat</dt>
                  <dd className="mt-0.5 leading-relaxed text-[#52657A]">
                    {location.address || location.region || 'Kabupaten Jepara, Jawa Tengah'}
                  </dd>
                </div>
              </div>
              {location.openingHours && (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#3978B8]" />
                  <div>
                    <dt className="font-semibold text-[#172B40]">Jam Operasional</dt>
                    <dd className="mt-0.5 text-[#52657A]">{location.openingHours}</dd>
                  </div>
                </div>
              )}
              {location.phone && (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#3978B8]" />
                  <div>
                    <dt className="font-semibold text-[#172B40]">Telepon</dt>
                    <dd className="mt-0.5 text-[#52657A]">{location.phone}</dd>
                  </div>
                </div>
              )}
              {location.website && (
                <div className="flex items-start gap-2.5">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#3978B8]" />
                  <div className="min-w-0">
                    <dt className="font-semibold text-[#172B40]">Website</dt>
                    <dd className="mt-0.5 truncate">
                      <a
                        href={location.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#3978B8] hover:underline"
                      >
                        Kunjungi Situs
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>
                </div>
              )}
            </dl>

            <div className="mt-5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs">
              <p className="font-semibold text-[#163A5F]">Koordinat WGS84 (EPSG:4326)</p>
              <p className="mt-1 font-mono text-[12px] text-[#52657A]">
                {formatCoord(location.latitude)}, {formatCoord(location.longitude)}
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <Link
                to={`/peta?focus=${encodeURIComponent(location.id)}&route=1`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#163A5F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48]"
              >
                <Navigation className="h-3.5 w-3.5" />
                Tampilkan Rute di Peta
              </Link>
              <a
                href={buildGoogleMapsUrl(location.latitude, location.longitude, location.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E7ECF2] bg-white px-4 py-2.5 text-xs font-semibold text-[#163A5F] hover:bg-[#EAF3FB]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Buka di Google Maps
              </a>
              <Link
                to={`/peta?focus=${encodeURIComponent(location.id)}`}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E7ECF2] bg-[#F7F9FC] px-4 py-2 text-xs font-semibold text-[#52657A] hover:bg-[#EAF3FB] hover:text-[#163A5F]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Lihat di Peta Utama
              </Link>
            </div>
          </div>

          {/* Mini Map */}
          <div className="overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white">
            <div className="h-60 w-full">
              <JeparaMap
                locations={[location]}
                categories={categories}
                center={[location.latitude, location.longitude]}
                zoom={15}
                selectedId={location.id}
                showControls={false}
                showLegend={false}
                heightClass="h-full"
                testId="detail-mini-map"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
