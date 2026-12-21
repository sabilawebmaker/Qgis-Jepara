import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { MarkerPinIcon } from '../../components/ui/MarkerPinIcon';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { JEPARA_REGIONS } from '../../lib/constants';
import {
  deleteCandidate,
  deleteLocation,
  fetchCandidates,
  fetchCategories,
  fetchLocations,
  importCsvRows,
  toggleLocationPublish,
} from '../../lib/firestore-service';
import { MARKER_CATALOG, getMarkerDef } from '../../lib/marker-catalog';
import {
  buildCsvTemplate,
  exportLocationsToCsv,
  formatCoord,
  parseLocationsCsv,
} from '../../utils/gis';
import type { Category, CsvImportRow, LocationCandidate, PlaceLocation } from '../../types/gis';

function downloadText(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminLocationsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'lokasi' | 'kandidat'>('lokasi');
  const [locations, setLocations] = useState<PlaceLocation[]>([]);
  const [candidates, setCandidates] = useState<LocationCandidate[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');

  const [locToDelete, setLocToDelete] = useState<PlaceLocation | null>(null);
  const [candToDelete, setCandToDelete] = useState<LocationCandidate | null>(null);

  // CSV Preview modal with auto-detected 3D icons
  const [csvPreviewRows, setCsvPreviewRows] = useState<CsvImportRow[] | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const actor = {
    uid: user?.uid || '',
    name: profile?.fullName || user?.displayName || 'Administrator',
  };

  const load = async () => {
    setLoading(true);
    try {
      const [locs, cands, cats] = await Promise.all([
        fetchLocations({ includeDrafts: true, maxResults: 200 }),
        fetchCandidates(),
        fetchCategories(),
      ]);
      setLocations(locs);
      setCandidates(cands);
      setCategories(cats);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((l) => {
      if (categoryFilter !== 'all' && l.categoryId !== categoryFilter) return false;
      if (regionFilter !== 'all' && l.region !== regionFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.categoryName.toLowerCase().includes(q) ||
        l.address.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q)
      );
    });
  }, [locations, search, categoryFilter, regionFilter]);

  const unmappedCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => c.status === 'unmapped')
      .filter((c) => {
        if (regionFilter !== 'all' && c.region !== regionFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.suggestedCategory.toLowerCase().includes(q) ||
          c.region.toLowerCase().includes(q)
        );
      });
  }, [candidates, search, regionFilter]);

  const handleTogglePublish = async (loc: PlaceLocation) => {
    try {
      await toggleLocationPublish(loc, actor);
      showToast(
        loc.isPublished ? `"${loc.name}" diubah ke draft.` : `"${loc.name}" dipublikasikan.`,
        'success',
      );
      await load();
    } catch {
      showToast('Gagal mengubah status publikasi.', 'error');
    }
  };

  const handleDeleteLocation = async () => {
    if (!locToDelete) return;
    try {
      await deleteLocation(locToDelete, actor);
      showToast(`"${locToDelete.name}" dihapus.`, 'info');
      setLocToDelete(null);
      await load();
    } catch {
      showToast('Gagal menghapus lokasi.', 'error');
    }
  };

  const handleDeleteCandidate = async () => {
    if (!candToDelete) return;
    try {
      await deleteCandidate(candToDelete, actor);
      showToast(`Kandidat "${candToDelete.name}" dihapus.`, 'info');
      setCandToDelete(null);
      await load();
    } catch {
      showToast('Gagal menghapus kandidat.', 'error');
    }
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseLocationsCsv(text);
      if (rows.length === 0) {
        showToast('Berkas CSV kosong atau format header tidak valid.', 'error');
        return;
      }
      setCsvPreviewRows(rows);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membaca berkas CSV.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleChangePreviewIcon = (rowIndex: number, iconKey: string) => {
    const def = getMarkerDef(iconKey);
    setCsvPreviewRows((prev) =>
      prev
        ? prev.map((row, idx) =>
            idx === rowIndex
              ? { ...row, markerIcon: def.key, markerColor: def.color }
              : row,
          )
        : prev,
    );
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreviewRows) return;
    const valid = csvPreviewRows.filter((r) => r.errors.length === 0);
    if (valid.length === 0) {
      showToast('Tidak ada baris valid untuk diimpor.', 'error');
      return;
    }
    setImportingCsv(true);
    try {
      const res = await importCsvRows(csvPreviewRows, categories, actor);
      showToast(
        `Impor selesai: ${res.importedLocations} lokasi terpetakan & ${res.importedCandidates} kandidat.`,
        'success',
      );
      setCsvPreviewRows(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengimpor CSV.', 'error');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Data Lokasi</h1>
          <p className="mt-1 text-sm text-[#52657A]">
            Kelola titik terpetakan, pilih ikon 3D, serta impor CSV dengan deteksi ikon otomatis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadText(buildCsvTemplate(), 'template-sig-jepara.csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-xs font-semibold text-[#163A5F] hover:bg-[#EAF3FB]"
          >
            <Download className="h-3.5 w-3.5" />
            Template CSV
          </button>
          <button
            type="button"
            onClick={() => downloadText(exportLocationsToCsv(locations), 'sig-jepara-lokasi.csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-xs font-semibold text-[#163A5F] hover:bg-[#EAF3FB]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3978B8]/40 bg-[#EAF3FB] px-3 py-2 text-xs font-semibold text-[#163A5F] hover:bg-[#d8e9f8]"
          >
            <Upload className="h-3.5 w-3.5 text-[#3978B8]" />
            Import CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCsvFile} />
          <Link
            to="/admin/tambah"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#163A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102c48]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Lokasi
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#E7ECF2]">
        <button
          type="button"
          onClick={() => setTab('lokasi')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'lokasi' ? 'border-[#163A5F] text-[#163A5F]' : 'border-transparent text-[#8492A6]'
          }`}
        >
          Terpetakan ({locations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('kandidat')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'kandidat' ? 'border-[#163A5F] text-[#163A5F]' : 'border-transparent text-[#8492A6]'
          }`}
        >
          Kandidat Belum Dipetakan ({candidates.filter((c) => c.status === 'unmapped').length})
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, alamat, atau kategori..."
            className="w-full rounded-xl border border-[#E7ECF2] bg-white py-2 pl-9 pr-3 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
          />
        </div>
        {tab === 'lokasi' && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="rounded-xl border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:outline-none"
        >
          <option value="all">Semua Kecamatan</option>
          {JEPARA_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E7ECF2] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#8492A6]">Memuat data...</div>
        ) : tab === 'lokasi' ? (
          filteredLocations.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#8492A6]">
              Belum ada lokasi terpetakan yang cocok.
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[#52657A]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ikon &amp; Nama Lokasi</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Wilayah</th>
                  <th className="px-4 py-3 font-semibold">Koordinat</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredLocations.map((loc) => (
                  <tr key={loc.id} className="hover:bg-[#F7F9FC]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <MarkerPinIcon
                          iconKey={loc.markerIcon || loc.categoryName}
                          color={loc.markerColor}
                          size={24}
                        />
                        <div>
                          <p className="font-bold text-[#172B40]">{loc.name}</p>
                          <p className="line-clamp-1 max-w-[240px] text-[11px] text-[#8492A6]">
                            {loc.address || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#3978B8]">{loc.categoryName}</td>
                    <td className="px-4 py-3 text-[#52657A]">{loc.region}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#52657A]">
                      {formatCoord(loc.latitude, 5)}, {formatCoord(loc.longitude, 5)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          loc.isPublished ? 'text-[#239B75]' : 'text-[#8492A6]'
                        }`}
                      >
                        {loc.isPublished ? 'Publik' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleTogglePublish(loc)}
                          title={loc.isPublished ? 'Ubah ke Draft' : 'Publikasikan'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#52657A] hover:bg-[#EAF3FB]"
                        >
                          {loc.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <Link
                          to={`/admin/edit/${loc.id}`}
                          aria-label={`Edit ${loc.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#52657A] hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Hapus ${loc.name}`}
                          onClick={() => setLocToDelete(loc)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#52657A] hover:border-[#DC5555]/40 hover:text-[#DC5555]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[#52657A]">
              <tr>
                <th className="px-4 py-3 font-semibold">Nama Kandidat</th>
                <th className="px-4 py-3 font-semibold">Saran Kategori</th>
                <th className="px-4 py-3 font-semibold">Wilayah</th>
                <th className="px-4 py-3 font-semibold">Catatan</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {unmappedCandidates.map((cand) => (
                <tr key={cand.id} className="hover:bg-[#F7F9FC]/60">
                  <td className="px-4 py-3 font-bold text-[#172B40]">{cand.name}</td>
                  <td className="px-4 py-3 font-medium text-[#3978B8]">{cand.suggestedCategory}</td>
                  <td className="px-4 py-3 text-[#52657A]">{cand.region}</td>
                  <td className="max-w-[260px] px-4 py-3 text-[#8492A6]">{cand.notes}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        to={`/admin/tambah?candidateId=${encodeURIComponent(cand.id)}&name=${encodeURIComponent(cand.name)}&category=${encodeURIComponent(cand.suggestedCategory)}&region=${encodeURIComponent(cand.region || 'Kecamatan Jepara')}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#163A5F] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#102c48]"
                      >
                        <MapPin className="h-3 w-3" />
                        Verifikasi di Peta
                      </Link>
                      <button
                        type="button"
                        aria-label={`Hapus kandidat ${cand.name}`}
                        onClick={() => setCandToDelete(cand)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#8492A6] hover:text-[#DC5555]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {unmappedCandidates.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#8492A6]">
                    <CheckCircle2 className="mx-auto mb-2 h-5 w-5 text-[#239B75]" />
                    Seluruh kandidat telah diverifikasi!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* CSV AUTO-ICON PREVIEW MODAL */}
      {csvPreviewRows && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#163A5F]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E7ECF2] px-5 py-4">
              <div>
                <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#163A5F]">
                  <Sparkles className="h-4 w-4 text-[#3978B8]" />
                  Pratinjau Import CSV &amp; Deteksi Ikon Otomatis
                </h2>
                <p className="mt-0.5 text-xs text-[#52657A]">
                  Sistem otomatis memilih ikon 3D berdasarkan nama, kategori, dan deskripsi. Anda
                  masih bisa menyesuaikan sebelum menyimpan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup pratinjau CSV"
                onClick={() => setCsvPreviewRows(null)}
                className="rounded-lg p-1.5 text-[#8492A6] hover:bg-[#F7F9FC] hover:text-[#172B40]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-4">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[#52657A]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Baris</th>
                    <th className="px-3 py-2 font-semibold">Nama &amp; Deskripsi</th>
                    <th className="px-3 py-2 font-semibold">Ikon Otomatis</th>
                    <th className="px-3 py-2 font-semibold">Tujuan</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {csvPreviewRows.map((row, idx) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2.5 font-mono text-[#8492A6]">{row.rowNumber}</td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-[#172B40]">{row.name || '—'}</p>
                        <p className="line-clamp-1 max-w-[240px] text-[11px] text-[#8492A6]">
                          {row.description || row.categoryName}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <MarkerPinIcon iconKey={row.markerIcon} size={24} />
                          <select
                            value={row.markerIcon}
                            onChange={(e) => handleChangePreviewIcon(idx, e.target.value)}
                            className="rounded-lg border border-[#E7ECF2] bg-white px-2 py-1 text-[11px] font-medium text-[#172B40]"
                          >
                            {MARKER_CATALOG.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[#52657A]">
                        {row.target === 'location' ? 'Peta (Berkoordinat)' : 'Kandidat'}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.errors.length === 0 ? (
                          <span className="font-semibold text-[#239B75]">Siap</span>
                        ) : (
                          <span className="text-[#DC5555]">{row.errors[0]}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-[#E7ECF2] bg-[#F7F9FC] px-5 py-3.5">
              <p className="text-xs text-[#52657A]">
                {csvPreviewRows.filter((r) => r.errors.length === 0).length} dari{' '}
                {csvPreviewRows.length} baris siap diimpor.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCsvPreviewRows(null)}
                  className="rounded-full border border-[#E7ECF2] bg-white px-4 py-2 text-xs font-semibold text-[#172B40]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => void handleConfirmCsvImport()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#163A5F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#102c48] disabled:opacity-50"
                >
                  {importingCsv && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Konfirmasi Impor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(locToDelete)}
        title="Hapus Lokasi?"
        description={`Lokasi "${locToDelete?.name}" akan dihapus permanen dari database dan peta publik.`}
        onConfirm={() => void handleDeleteLocation()}
        onCancel={() => setLocToDelete(null)}
      />
      <ConfirmDialog
        open={Boolean(candToDelete)}
        title="Hapus Kandidat?"
        description={`Kandidat "${candToDelete?.name}" akan dihapus dari antrean verifikasi.`}
        onConfirm={() => void handleDeleteCandidate()}
        onCancel={() => setCandToDelete(null)}
      />
    </div>
  );
}
