import { useEffect, useState } from 'react';
import { Check, Star, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { deleteReview, fetchAllReviews, moderateReview } from '../../lib/firestore-service';
import type { ReviewRecord } from '../../types/gis';

export function AdminReviewsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState<ReviewRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchAllReviews(100);
      setReviews(list);
    } catch {
      showToast('Gagal memuat daftar ulasan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const actor = {
    uid: user?.uid || '',
    name: profile?.fullName || user?.displayName || 'Administrator',
  };

  const handleModerate = async (rev: ReviewRecord, status: 'approved' | 'rejected') => {
    try {
      await moderateReview(rev, status, actor);
      showToast(
        status === 'approved' ? 'Ulasan disetujui dan tampil di publik.' : 'Ulasan ditolak.',
        'success',
      );
      await load();
    } catch {
      showToast('Gagal memoderasi ulasan.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteReview(toDelete.id, toDelete.locationName, actor);
      showToast('Ulasan berhasil dihapus.', 'info');
      setToDelete(null);
      await load();
    } catch {
      showToast('Gagal menghapus ulasan.', 'error');
    }
  };

  const visible = reviews.filter((r) => (filter === 'all' ? true : r.status === filter));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Moderasi Ulasan</h1>
        <p className="mt-1 text-sm text-[#52657A]">
          Setujui atau tolak ulasan pengunjung sebelum ditampilkan pada halaman detail tempat.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `Semua (${reviews.length})` },
          { id: 'pending', label: `Menunggu (${reviews.filter((r) => r.status === 'pending').length})` },
          { id: 'approved', label: `Disetujui (${reviews.filter((r) => r.status === 'approved').length})` },
          { id: 'rejected', label: `Ditolak (${reviews.filter((r) => r.status === 'rejected').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? 'bg-[#163A5F] text-white'
                : 'border border-[#E7ECF2] bg-white text-[#52657A] hover:bg-[#EAF3FB]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E7ECF2] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#8492A6]">Memuat ulasan...</div>
        ) : visible.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#8492A6]">
            Tidak ada ulasan pada filter ini.
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {visible.map((rev) => (
              <div key={rev.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#172B40]">{rev.locationName}</p>
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#D97706]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {rev.rating}/5
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        rev.status === 'approved'
                          ? 'text-[#239B75]'
                          : rev.status === 'rejected'
                            ? 'text-[#DC5555]'
                            : 'text-[#3978B8]'
                      }`}
                    >
                      {rev.status === 'approved'
                        ? 'Disetujui'
                        : rev.status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu Moderasi'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#52657A]">{rev.comment}</p>
                  <p className="mt-1.5 text-[11px] text-[#8492A6]">Oleh: {rev.userName}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {rev.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => void handleModerate(rev, 'approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#239B75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e8564]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Setujui
                    </button>
                  )}
                  {rev.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => void handleModerate(rev, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E7ECF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#52657A] hover:bg-[#F7F9FC]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Tolak
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Hapus ulasan"
                    onClick={() => setToDelete(rev)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#8492A6] hover:border-[#DC5555]/40 hover:text-[#DC5555]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Hapus Ulasan?"
        description={`Ulasan dari "${toDelete?.userName}" pada "${toDelete?.locationName}" akan dihapus permanen.`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
