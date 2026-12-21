import { useEffect, useState } from 'react';
import { Edit2, Plus, Save, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORY_ICON_OPTIONS } from '../../lib/constants';
import { deleteCategory, fetchCategories, saveCategory } from '../../lib/firestore-service';
import { getCategoryIconComponent } from '../../utils/marker-icons';
import type { Category, CategoryIconKey } from '../../types/gis';

const COLOR_PRESETS = [
  '#E67E22',
  '#239B75',
  '#1E88E5',
  '#0D9488',
  '#3978B8',
  '#7C3AED',
  '#DB2777',
  '#DC5555',
  '#163A5F',
  '#64748B',
];

export function AdminCategoriesPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<CategoryIconKey>('map-pin');
  const [color, setColor] = useState('#3978B8');
  const [toDelete, setToDelete] = useState<Category | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchCategories();
      setCategories(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setIcon('map-pin');
    setColor('#3978B8');
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setIcon(cat.icon || 'map-pin');
    setColor(cat.color || '#3978B8');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (name.trim().length < 2) {
      showToast('Nama kategori minimal 2 karakter.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveCategory(
        { id: editingId ?? undefined, name, icon, description, color },
        { uid: user.uid, name: profile?.fullName || user.displayName || 'Administrator' },
      );
      showToast(
        editingId ? 'Kategori berhasil diperbarui.' : 'Kategori baru berhasil ditambahkan.',
        'success',
      );
      resetForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan kategori.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete || !user) return;
    try {
      await deleteCategory(toDelete, {
        uid: user.uid,
        name: profile?.fullName || user.displayName || 'Administrator',
      });
      showToast(`Kategori "${toDelete.name}" dihapus.`, 'info');
      setToDelete(null);
      await load();
    } catch {
      showToast('Gagal menghapus kategori.', 'error');
    }
  };

  const PreviewIcon = getCategoryIconComponent(icon);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Manajemen Kategori</h1>
        <p className="mt-1 text-sm text-[#52657A]">
          Tambah atau sesuaikan kategori dinamis beserta ikon dan warna marker peta.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E7ECF2] bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#163A5F]">
              {editingId ? 'Edit Kategori' : 'Tambah Kategori Baru'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-[#8492A6] hover:text-[#172B40]"
              >
                <X className="h-3.5 w-3.5" />
                Batal
              </button>
            )}
          </div>

          {/* Live Marker Preview */}
          <div className="flex items-center gap-3 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-white shadow"
              style={{ backgroundColor: color }}
            >
              <PreviewIcon className="h-4 w-4" />
            </span>
            <span className="rounded-lg border border-[#E7ECF2] bg-white px-2.5 py-1 text-xs font-semibold text-[#172B40] shadow-sm">
              {name.trim() || 'Pratinjau Label Peta'}
            </span>
          </div>

          <div>
            <label htmlFor="cat-name" className="block text-xs font-semibold text-[#172B40]">
              Nama Kategori
            </label>
            <input
              id="cat-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Sentra Ukir"
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cat-desc" className="block text-xs font-semibold text-[#172B40]">
              Deskripsi Singkat
            </label>
            <textarea
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Jenis tempat yang termasuk dalam kategori ini..."
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-[#172B40]">Pilih Ikon Marker</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const OptIcon = getCategoryIconComponent(opt.key);
                const selected = icon === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    title={opt.label}
                    onClick={() => setIcon(opt.key)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[10px] transition-colors ${
                      selected
                        ? 'border-[#163A5F] bg-[#EAF3FB] font-semibold text-[#163A5F]'
                        : 'border-[#E7ECF2] text-[#52657A] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <OptIcon className="h-4 w-4" />
                    <span className="truncate max-w-full">{opt.label.split(' / ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#172B40]">Warna Marker</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Pilih warna ${hex}`}
                  onClick={() => setColor(hex)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    color.toLowerCase() === hex.toLowerCase()
                      ? 'scale-110 border-[#163A5F]'
                      : 'border-white shadow-sm'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Warna kustom"
                className="h-7 w-9 cursor-pointer rounded border border-[#E7ECF2]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48] disabled:opacity-50"
          >
            {editingId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah Kategori'}
          </button>
        </form>

        {/* Category List */}
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-5 lg:col-span-7">
          <h2 className="text-sm font-bold text-[#163A5F]">
            Daftar Kategori ({categories.length})
          </h2>
          {loading ? (
            <div className="mt-4 space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 animate-pulse rounded-xl bg-[#F1F5F9]" />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#8492A6]">
              Belum ada kategori. Tambahkan dari formulir di samping atau muat 8 kategori utama di halaman Overview.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[#F1F5F9]">
              {categories.map((cat) => {
                const Icon = getCategoryIconComponent(cat.icon);
                return (
                  <div key={cat.id} className="flex items-center gap-3.5 py-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: cat.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#172B40]">{cat.name}</p>
                      <p className="truncate text-xs text-[#8492A6]">
                        {cat.description || `Ikon: ${cat.icon}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit kategori ${cat.name}`}
                        onClick={() => handleEdit(cat)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#52657A] hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus kategori ${cat.name}`}
                        onClick={() => setToDelete(cat)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#52657A] hover:border-[#DC5555]/40 hover:text-[#DC5555]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Hapus Kategori?"
        description={`Kategori "${toDelete?.name}" akan dihapus dari daftar. Pastikan tidak ada lokasi penting yang bergantung padanya.`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
