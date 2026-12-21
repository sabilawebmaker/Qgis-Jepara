import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Save, Sparkles, Upload } from 'lucide-react';
import { LocationPickerMap } from '../../components/map/LocationPickerMap';
import { LocationImage } from '../../components/ui/LocationImage';
import { MarkerPinIcon } from '../../components/ui/MarkerPinIcon';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { JEPARA_REGIONS } from '../../lib/constants';
import {
  createLocation,
  fetchCategories,
  fetchLocationById,
  updateLocation,
  uploadLocationImage,
} from '../../lib/firestore-service';
import {
  MARKER_CATALOG,
  getMarkerDef,
  inferMarkerIconFromText,
} from '../../lib/marker-catalog';
import { validateLocationForm } from '../../utils/gis';
import type { Category, NominatimResult } from '../../types/gis';

const ICON_GROUPS = [
  'Semua',
  'Kuliner',
  'Wisata & Alam',
  'Hiburan',
  'Fasilitas Publik',
  'Landmark & Ruang Publik',
  'Akomodasi',
] as const;

export function AdminLocationFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const isEdit = Boolean(id);
  const candidateId = searchParams.get('candidateId') || undefined;

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(searchParams.get('name') || '');
  const [categoryId, setCategoryId] = useState('');
  const [region, setRegion] = useState(searchParams.get('region') || 'Kecamatan Jepara');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [markerIcon, setMarkerIcon] = useState<string>('');
  const [markerIconGroup, setMarkerIconGroup] = useState<string>('Semua');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [ratingText, setRatingText] = useState('');
  const [ratingCount, setRatingCount] = useState(0);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const cats = await fetchCategories();
        if (!active) return;
        setCategories(cats);

        if (id) {
          const existing = await fetchLocationById(id);
          if (!active) return;
          if (!existing) {
            showToast('Lokasi tidak ditemukan.', 'error');
            navigate('/admin/lokasi');
            return;
          }
          setName(existing.name);
          setCategoryId(existing.categoryId);
          setRegion(existing.region || 'Kecamatan Jepara');
          setAddress(existing.address);
          setDescription(existing.description);
          setPhone(existing.phone);
          setWebsite(existing.website || '');
          setOpeningHours(existing.openingHours);
          setImageUrl(existing.imageUrl);
          setMarkerIcon(
            existing.markerIcon ||
              inferMarkerIconFromText(existing.name, existing.categoryName, existing.description),
          );
          setLatitude(existing.latitude);
          setLongitude(existing.longitude);
          setRatingText(existing.rating !== null ? String(existing.rating) : '');
          setRatingCount(existing.ratingCount || 0);
          setIsFeatured(existing.isFeatured);
          setIsPublished(existing.isPublished);
        } else {
          const suggestedCat = (searchParams.get('category') || '').toLowerCase();
          const matched = cats.find(
            (c) => c.name.toLowerCase() === suggestedCat || c.slug === suggestedCat,
          );
          if (matched) setCategoryId(matched.id);
          else if (cats[0]) setCategoryId(cats[0].id);

          const initialName = searchParams.get('name') || '';
          setMarkerIcon(inferMarkerIconFromText(initialName, suggestedCat, ''));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const activeIconDef = getMarkerDef(
    markerIcon || inferMarkerIconFromText(name, selectedCategory?.name || '', description),
  );

  const visibleIcons = useMemo(
    () =>
      markerIconGroup === 'Semua'
        ? MARKER_CATALOG
        : MARKER_CATALOG.filter((item) => item.group === markerIconGroup),
    [markerIconGroup],
  );

  const handleAutoDetectIcon = () => {
    const suggested = inferMarkerIconFromText(name, selectedCategory?.name || '', description);
    setMarkerIcon(suggested);
    const def = getMarkerDef(suggested);
    showToast(`Ikon otomatis dipilih: ${def.label} (${def.description})`, 'info');
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadLocationImage(file);
      setImageUrl(url);
      showToast('Foto berhasil diunggah.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSuggestionSelect = (result: NominatimResult) => {
    if (!address.trim()) {
      setAddress(result.displayName.slice(0, 300));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const parsedRating = ratingText.trim() ? Number(ratingText) : null;
    const payload = {
      name,
      categoryId,
      region,
      address,
      description,
      phone,
      website,
      openingHours,
      imageUrl,
      markerIcon: activeIconDef.key,
      markerColor: activeIconDef.color,
      latitude,
      longitude,
      rating: parsedRating,
      ratingCount,
      isFeatured,
      isPublished,
      candidateId,
    };

    const formErrors = validateLocationForm(payload);
    setErrors(formErrors);
    if (Object.keys(formErrors).length > 0) {
      showToast('Periksa kembali data dan pastikan titik lokasi sudah dipilih pada peta.', 'error');
      return;
    }

    setSaving(true);
    const actor = {
      uid: user.uid,
      name: profile?.fullName || user.displayName || 'Administrator',
    };
    const catName = selectedCategory?.name || 'Lainnya';

    try {
      if (isEdit && id) {
        await updateLocation(id, payload, catName, actor);
        showToast(`"${name.trim()}" berhasil diperbarui.`, 'success');
      } else {
        await createLocation(payload, catName, actor);
        showToast(`"${name.trim()}" berhasil ditambahkan ke peta SIG Jepara.`, 'success');
      }
      navigate('/admin/lokasi');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan lokasi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[#8492A6]">Memuat formulir lokasi...</div>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/lokasi"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3978B8] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Data Lokasi
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#163A5F]">
            {isEdit
              ? 'Edit Lokasi'
              : candidateId
                ? 'Verifikasi Kandidat Lokasi'
                : 'Tambah Lokasi Baru'}
          </h1>
          <p className="mt-1 text-xs text-[#52657A]">
            Pilih ikon marker 3D yang sesuai lalu klik langsung titik lokasi pada peta.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#163A5F] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48] disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Lokasi'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Fields */}
        <div className="space-y-4 rounded-2xl border border-[#E7ECF2] bg-white p-5 xl:col-span-5">
          <div>
            <label htmlFor="loc-name" className="block text-xs font-semibold text-[#172B40]">
              Nama Tempat *
            </label>
            <input
              id="loc-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Kopi Pesisir atau Pantai Bandengan"
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
            {errors.name && <p className="mt-1 text-xs text-[#DC5555]">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="loc-cat" className="block text-xs font-semibold text-[#172B40]">
                Kategori *
              </label>
              <select
                id="loc-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
              >
                <option value="">Pilih kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && <p className="mt-1 text-xs text-[#DC5555]">{errors.categoryId}</p>}
            </div>

            <div>
              <label htmlFor="loc-region" className="block text-xs font-semibold text-[#172B40]">
                Wilayah / Kecamatan
              </label>
              <select
                id="loc-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
              >
                {JEPARA_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* MODERN 3D MARKER ICON PICKER */}
          <div className="rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MarkerPinIcon iconKey={activeIconDef.key} size={30} />
                <div>
                  <p className="text-xs font-bold text-[#163A5F]">
                    Ikon Peta: {activeIconDef.label}
                  </p>
                  <p className="text-[11px] text-[#52657A]">{activeIconDef.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAutoDetectIcon}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#3978B8] shadow-sm ring-1 ring-[#E7ECF2] hover:bg-[#EAF3FB]"
              >
                <Sparkles className="h-3 w-3" />
                Auto
              </button>
            </div>

            <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {ICON_GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setMarkerIconGroup(grp)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                    markerIconGroup === grp
                      ? 'bg-[#163A5F] text-white'
                      : 'bg-white text-[#52657A] hover:bg-[#EAF3FB]'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>

            <div className="mt-2.5 grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-5">
              {visibleIcons.map((item) => {
                const selected = activeIconDef.key === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={`${item.label} — ${item.description}`}
                    onClick={() => setMarkerIcon(item.key)}
                    className={`flex flex-col items-center rounded-xl border p-1.5 text-center transition-all ${
                      selected
                        ? 'border-[#163A5F] bg-[#EAF3FB] shadow-sm ring-1 ring-[#163A5F]/20'
                        : 'border-[#E7ECF2] bg-white hover:border-[#3978B8]/40'
                    }`}
                  >
                    <MarkerPinIcon iconKey={item.key} size={24} />
                    <span className="mt-1 line-clamp-1 text-[9.5px] font-semibold leading-tight text-[#172B40]">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="loc-address" className="block text-xs font-semibold text-[#172B40]">
              Alamat Lengkap
            </label>
            <textarea
              id="loc-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jl. ..., Desa/Kelurahan, Kecamatan, Jepara"
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="loc-desc" className="block text-xs font-semibold text-[#172B40]">
              Deskripsi
            </label>
            <textarea
              id="loc-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Daya tarik, fasilitas, atau keterangan lokasi (mis. kedai kopi, pantai pasir putih)..."
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="loc-phone" className="block text-xs font-semibold text-[#172B40]">
                Telepon / WhatsApp
              </label>
              <input
                id="loc-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08..."
                className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="loc-hours" className="block text-xs font-semibold text-[#172B40]">
                Jam Operasional
              </label>
              <input
                id="loc-hours"
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="08.00 – 17.00 WIB"
                className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="loc-web" className="block text-xs font-semibold text-[#172B40]">
              Website (Opsional)
            </label>
            <input
              id="loc-web"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
            {errors.website && <p className="mt-1 text-xs text-[#DC5555]">{errors.website}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3">
            <div>
              <label htmlFor="loc-rating" className="block text-[11px] font-semibold text-[#172B40]">
                Rating Terverifikasi (1–5)
              </label>
              <input
                id="loc-rating"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={ratingText}
                onChange={(e) => setRatingText(e.target.value)}
                placeholder="Kosongkan jika belum ada"
                className="mt-1 w-full rounded-lg border border-[#E7ECF2] bg-white px-2.5 py-1.5 text-xs"
              />
              {errors.rating && <p className="mt-1 text-[11px] text-[#DC5555]">{errors.rating}</p>}
            </div>
            <div>
              <label htmlFor="loc-rcount" className="block text-[11px] font-semibold text-[#172B40]">
                Jumlah Ulasan
              </label>
              <input
                id="loc-rcount"
                type="number"
                min="0"
                value={ratingCount}
                onChange={(e) => setRatingCount(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-[#E7ECF2] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="loc-img" className="block text-xs font-semibold text-[#172B40]">
              Foto Lokasi (URL atau Unggah)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="loc-img"
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="min-w-0 flex-1 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-xs text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-xs font-semibold text-[#163A5F] hover:bg-[#EAF3FB]">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Unggah
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUploadPhoto} />
              </label>
            </div>
            {imageUrl && (
              <div className="mt-2 h-28 w-full overflow-hidden rounded-xl border border-[#E7ECF2]">
                <LocationImage
                  src={imageUrl}
                  alt={name || 'Pratinjau foto'}
                  category={selectedCategory?.name}
                  categoryIcon={selectedCategory?.icon}
                  categoryColor={activeIconDef.color}
                  className="h-full w-full"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-5 pt-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#172B40]">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#163A5F]"
              />
              Publikasikan ke peta publik
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#172B40]">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#3978B8]"
              />
              Tampilkan di pilihan utama
            </label>
          </div>
        </div>

        {/* Interactive Map Picker */}
        <div className="flex flex-col xl:col-span-7">
          {errors.coordinates && (
            <div className="mb-3 rounded-xl border border-[#DC5555]/40 bg-[#DC5555]/5 px-4 py-2.5 text-xs font-semibold text-[#DC5555]">
              {errors.coordinates}
            </div>
          )}
          <LocationPickerMap
            latitude={latitude}
            longitude={longitude}
            markerColor={activeIconDef.color}
            markerIcon={activeIconDef.key}
            markerLabel={name}
            onChangeCoordinates={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
              if (lat !== null && lng !== null) {
                setErrors((prev) => {
                  const next = { ...prev };
                  delete next.coordinates;
                  return next;
                });
              }
            }}
            onSuggestionSelect={handleSuggestionSelect}
          />
        </div>
      </div>
    </form>
  );
}
