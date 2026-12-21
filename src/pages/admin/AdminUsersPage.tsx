import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ADMIN_BOOTSTRAP_EMAIL } from '../../lib/constants';
import { mapAuthErrorMessage, sendResetEmail } from '../../lib/firebase';
import {
  fetchAllUsers,
  updateUserAccountStatus,
  updateUserRole,
} from '../../lib/firestore-service';
import type { AuthProviderType, UserAccountStatus, UserProfile } from '../../types/gis';

function formatProviderLabel(provider?: AuthProviderType): string {
  switch (provider) {
    case 'google':
      return 'Google (Gmail)';
    case 'password':
      return 'Email & Password';
    case 'both':
      return 'Google & Email';
    default:
      return 'Belum tercatat';
  }
}

function ProviderBadge({ provider }: { provider?: AuthProviderType }) {
  if (provider === 'google') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE6F2] bg-[#F4F8FD] px-2.5 py-0.5 text-[11px] font-medium text-[#163A5F]">
        <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        Google (Gmail)
      </span>
    );
  }
  if (provider === 'password') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7ECF2] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
        <Mail className="h-3 w-3 text-[#3978B8]" />
        Email & Password
      </span>
    );
  }
  if (provider === 'both') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E7F5] bg-[#EFF6FC] px-2.5 py-0.5 text-[11px] font-medium text-[#1D568E]">
        <KeyRound className="h-3 w-3" />
        Google & Email
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
      Belum tercatat
    </span>
  );
}

function StatusBadge({ status, until }: { status?: UserAccountStatus; until?: string }) {
  if (status === 'banned') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
        <Ban className="h-3 w-3" />
        Nonaktif Permanen
      </span>
    );
  }
  if (status === 'suspended') {
    return (
      <span className="inline-flex flex-col items-start gap-0.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
          <Clock className="h-3 w-3" />
          Nonaktif Sementara
        </span>
        {until && (
          <span className="pl-1 text-[10px] text-[#92400E]">s/d {until}</span>
        )}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#187A5A]">
      <CheckCircle2 className="h-3 w-3" />
      Aktif
    </span>
  );
}

function UserAvatar({ user }: { user: UserProfile }) {
  const [imgError, setImgError] = useState(false);
  if (user.photoUrl && !imgError) {
    return (
      <img
        src={user.photoUrl}
        alt={user.fullName}
        onError={() => setImgError(true)}
        className="h-9 w-9 shrink-0 rounded-full border border-[#E7ECF2] object-cover"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF3FB] text-xs font-bold text-[#163A5F]">
      {(user.fullName || user.email || 'U')[0].toUpperCase()}
    </span>
  );
}

export function AdminUsersPage() {
  const { user: currentUser, profile: currentProfile } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserAccountStatus>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | 'google' | 'password' | 'both'>('all');

  const [roleTarget, setRoleTarget] = useState<UserProfile | null>(null);
  const [pendingRole, setPendingRole] = useState<'user' | 'admin'>('user');

  const [statusTarget, setStatusTarget] = useState<UserProfile | null>(null);
  const [pendingStatus, setPendingStatus] = useState<UserAccountStatus>('active');
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendUntil, setSuspendUntil] = useState('');

  const [recoveryTarget, setRecoveryTarget] = useState<UserProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const actor = {
    uid: currentUser?.uid || '',
    name: currentProfile?.fullName || currentUser?.displayName || 'Administrator',
  };

  const loadUsers = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const list = await fetchAllUsers(150);
      setUsers(list);
    } catch {
      showToast('Gagal memuat daftar pengguna.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadUsers(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const suspended = users.filter((u) => u.status === 'suspended').length;
    const banned = users.filter((u) => u.status === 'banned').length;
    return { total, admins, suspended, banned };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const st: UserAccountStatus = u.status || 'active';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (providerFilter !== 'all' && u.provider !== providerFilter) return false;
      if (q) {
        const hay = `${u.fullName} ${u.email || ''} ${u.uid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter, providerFilter]);

  const isProtectedAccount = (u: UserProfile) =>
    u.uid === currentUser?.uid || u.email === ADMIN_BOOTSTRAP_EMAIL;

  const openRoleModal = (target: UserProfile) => {
    setRoleTarget(target);
    setPendingRole(target.role === 'admin' ? 'user' : 'admin');
  };

  const openStatusModal = (target: UserProfile, initialStatus?: UserAccountStatus) => {
    setStatusTarget(target);
    setPendingStatus(initialStatus || target.status || 'suspended');
    setSuspendReason(target.suspendedReason || '');
    setSuspendUntil(target.suspendedUntil || '');
  };

  const handleSaveRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!roleTarget) return;
    setSubmitting(true);
    try {
      await updateUserRole(roleTarget, pendingRole, actor);
      setUsers((prev) =>
        prev.map((item) => (item.uid === roleTarget.uid ? { ...item, role: pendingRole } : item)),
      );
      showToast(
        `Peran ${roleTarget.fullName} diubah menjadi ${
          pendingRole === 'admin' ? 'Administrator' : 'Pengguna Biasa'
        }.`,
        'success',
      );
      setRoleTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah peran pengguna.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!statusTarget) return;
    if ((pendingStatus === 'suspended' || pendingStatus === 'banned') && !suspendReason.trim()) {
      showToast('Cantumkan alasan penonaktifan akun.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updateUserAccountStatus(
        statusTarget,
        {
          status: pendingStatus,
          reason: suspendReason,
          until: pendingStatus === 'suspended' ? suspendUntil : '',
        },
        actor,
      );
      setUsers((prev) =>
        prev.map((item) =>
          item.uid === statusTarget.uid
            ? {
                ...item,
                status: pendingStatus,
                suspendedReason: pendingStatus === 'active' ? '' : suspendReason.trim(),
                suspendedUntil: pendingStatus === 'suspended' ? suspendUntil : '',
              }
            : item,
        ),
      );
      showToast(
        pendingStatus === 'active'
          ? `Akun ${statusTarget.fullName} diaktifkan kembali.`
          : pendingStatus === 'suspended'
            ? `Akun ${statusTarget.fullName} dinonaktifkan sementara.`
            : `Akun ${statusTarget.fullName} dinonaktifkan permanen.`,
        'success',
      );
      setStatusTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status akun.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRecoveryEmail = async () => {
    if (!recoveryTarget?.email) {
      showToast('Alamat email pengguna belum tercatat.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await sendResetEmail(recoveryTarget.email);
      showToast(
        `Tautan pemulihan kata sandi dikirim ke ${recoveryTarget.email}.`,
        'success',
      );
      setRecoveryTarget(null);
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} disalin.`, 'info');
    } catch {
      showToast('Tidak dapat menyalin teks.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Manajemen Pengguna</h1>
          <p className="mt-1 text-sm text-[#52657A]">
            Atur peran akses (Admin / Pengguna Biasa), status akun sementara atau permanen, serta
            pantau metode login dan pemulihan akun pengguna.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers(true)}
          disabled={refreshing}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#DCE6F2] bg-white px-4 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F4F8FD] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      </div>

      {/* Security note on passwords */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#D4E4F4] bg-[#F2F7FD] p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#3978B8]" />
        <div className="text-xs leading-relaxed text-[#2C4B68]">
          <p className="font-semibold text-[#163A5F]">
            Perlindungan Kata Sandi &amp; Pemulihan Akun Aman
          </p>
          <p className="mt-0.5">
            Demi keamanan dan privasi, kata sandi pengguna dienkripsi penuh oleh Firebase
            Authentication sehingga tidak dapat disimpan atau dilihat oleh siapa pun. Anda dapat
            melihat <strong>alamat email</strong> serta <strong>metode login</strong> pengguna
            (Google/Gmail atau Email &amp; Password), lalu menggunakan tombol{' '}
            <strong>Kirim Reset Sandi</strong> untuk membantu pemulihan akun.
          </p>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#52657A]">Total Pengguna</span>
            <UserIcon className="h-4 w-4 text-[#3978B8]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#163A5F]">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#52657A]">Administrator</span>
            <Shield className="h-4 w-4 text-[#163A5F]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#163A5F]">{stats.admins}</p>
        </div>
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#52657A]">Nonaktif Sementara</span>
            <Clock className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#B45309]">{stats.suspended}</p>
        </div>
        <div className="rounded-2xl border border-[#E7ECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#52657A]">Nonaktif Permanen</span>
            <Ban className="h-4 w-4 text-[#DC5555]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">{stats.banned}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E7ECF2] bg-white p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, atau UID pengguna..."
            className="h-10 w-full rounded-full border border-[#E7ECF2] bg-[#F7F9FC] pl-10 pr-4 text-xs text-[#172B40] placeholder:text-[#94A3B8] focus:border-[#3978B8] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter peran"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'user')}
            className="h-10 rounded-full border border-[#E7ECF2] bg-[#F7F9FC] px-3.5 text-xs font-medium text-[#172B40] focus:border-[#3978B8] focus:outline-none"
          >
            <option value="all">Semua Peran</option>
            <option value="admin">Administrator</option>
            <option value="user">Pengguna Biasa</option>
          </select>
          <select
            aria-label="Filter status akun"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | UserAccountStatus)}
            className="h-10 rounded-full border border-[#E7ECF2] bg-[#F7F9FC] px-3.5 text-xs font-medium text-[#172B40] focus:border-[#3978B8] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="suspended">Nonaktif Sementara</option>
            <option value="banned">Nonaktif Permanen</option>
          </select>
          <select
            aria-label="Filter metode login"
            value={providerFilter}
            onChange={(e) =>
              setProviderFilter(e.target.value as 'all' | 'google' | 'password' | 'both')
            }
            className="h-10 rounded-full border border-[#E7ECF2] bg-[#F7F9FC] px-3.5 text-xs font-medium text-[#172B40] focus:border-[#3978B8] focus:outline-none"
          >
            <option value="all">Semua Login</option>
            <option value="google">Google (Gmail)</option>
            <option value="password">Email &amp; Password</option>
            <option value="both">Google &amp; Email</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E7ECF2] bg-white">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-[#8492A6]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat daftar pengguna...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#8492A6]">
            {users.length === 0
              ? 'Belum ada pengguna terdaftar.'
              : 'Tidak ada pengguna yang sesuai dengan filter.'}
          </div>
        ) : (
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-[#E7ECF2] bg-[#F7F9FC] text-[#52657A]">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Pengguna &amp; Email</th>
                <th className="px-4 py-3.5 font-semibold">Metode Login</th>
                <th className="px-4 py-3.5 font-semibold">Peran</th>
                <th className="px-4 py-3.5 font-semibold">Status Akun</th>
                <th className="px-4 py-3.5 font-semibold">Aktivitas</th>
                <th className="px-5 py-3.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredUsers.map((u) => {
                const locked = isProtectedAccount(u);
                const isBootstrap = u.email === ADMIN_BOOTSTRAP_EMAIL;
                const isSelf = u.uid === currentUser?.uid;
                return (
                  <tr key={u.uid} className="align-top hover:bg-[#F7F9FC]/60">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <UserAvatar user={u} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#172B40]">{u.fullName}</span>
                            {isSelf && (
                              <span className="rounded-full bg-[#EAF3FB] px-2 py-0.5 text-[10px] font-semibold text-[#163A5F]">
                                Anda
                              </span>
                            )}
                            {isBootstrap && (
                              <span className="rounded-full bg-[#163A5F] px-2 py-0.5 text-[10px] font-semibold text-white">
                                Utama
                              </span>
                            )}
                          </div>
                          {u.email ? (
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#52657A]">
                              <span className="truncate">{u.email}</span>
                              <button
                                type="button"
                                aria-label={`Salin email ${u.email}`}
                                onClick={() => void handleCopyText(u.email!, 'Email')}
                                className="rounded p-0.5 text-[#94A3B8] hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <p className="mt-0.5 text-[11px] italic text-[#94A3B8]">
                              Email belum tersinkron (login ulang)
                            </p>
                          )}
                          <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
                            UID: {u.uid.slice(0, 14)}...
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <ProviderBadge provider={u.provider} />
                        <span
                          className={`text-[10px] font-medium ${
                            u.emailVerified === false ? 'text-[#B45309]' : 'text-[#187A5A]'
                          }`}
                        >
                          {u.emailVerified === false
                            ? 'Email belum terverifikasi'
                            : 'Email terverifikasi'}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          u.role === 'admin'
                            ? 'bg-[#EAF3FB] text-[#163A5F]'
                            : 'bg-[#F1F5F9] text-[#52657A]'
                        }`}
                      >
                        {u.role === 'admin' ? (
                          <Shield className="h-3 w-3" />
                        ) : (
                          <UserIcon className="h-3 w-3" />
                        )}
                        {u.role === 'admin' ? 'Administrator' : 'Pengguna'}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={u.status} until={u.suspendedUntil} />
                      {u.suspendedReason && u.status !== 'active' && (
                        <p className="mt-1 max-w-[180px] text-[10px] leading-snug text-[#64748B]">
                          Alasan: {u.suspendedReason}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 text-[11px] text-[#52657A]">
                      <div>
                        <span className="text-[#94A3B8]">Gabung: </span>
                        {u.createdAt ? u.createdAt.toLocaleDateString('id-ID') : '—'}
                      </div>
                      <div className="mt-0.5">
                        <span className="text-[#94A3B8]">Masuk: </span>
                        {u.lastLoginAt ? u.lastLoginAt.toLocaleDateString('id-ID') : '—'}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={!u.email}
                          onClick={() => setRecoveryTarget(u)}
                          title={
                            u.email
                              ? 'Kirim tautan reset kata sandi ke email pengguna'
                              : 'Email belum tercatat'
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE6F2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#3978B8] hover:bg-[#F4F8FD] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <KeyRound className="h-3 w-3" />
                          Reset Sandi
                        </button>

                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => openRoleModal(u)}
                          title={
                            locked
                              ? 'Peran akun utama atau akun sendiri dilindungi'
                              : 'Atur peran pengguna'
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE6F2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#163A5F] hover:bg-[#F4F8FD] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Shield className="h-3 w-3" />
                          Role
                        </button>

                        {u.status === 'suspended' || u.status === 'banned' ? (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openStatusModal(u, 'active')}
                            className="inline-flex items-center gap-1 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1.5 text-[11px] font-semibold text-[#065F46] hover:bg-[#D1FAE5] disabled:opacity-40"
                          >
                            <UserCheck className="h-3 w-3" />
                            Aktifkan
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openStatusModal(u, 'suspended')}
                            title={
                              locked
                                ? 'Akun utama atau akun sendiri tidak dapat dinonaktifkan'
                                : 'Nonaktifkan akun sementara atau permanen'
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            Status
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Role Change */}
      {roleTarget && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-[#0E2947]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setRoleTarget(null)}
        >
          <form
            onSubmit={(e) => void handleSaveRole(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E2EAF3] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#163A5F]">Atur Peran Pengguna</h2>
                <p className="mt-0.5 text-xs text-[#52657A]">
                  {roleTarget.fullName} ({roleTarget.email || roleTarget.uid})
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => setRoleTarget(null)}
                className="rounded-full p-1.5 text-[#8492A6] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  pendingRole === 'user'
                    ? 'border-[#3978B8] bg-[#F2F7FD]'
                    : 'border-[#E7ECF2] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name="role-choice"
                  checked={pendingRole === 'user'}
                  onChange={() => setPendingRole('user')}
                  className="mt-1 accent-[#163A5F]"
                />
                <div>
                  <p className="text-sm font-semibold text-[#163A5F]">Pengguna Biasa</p>
                  <p className="mt-0.5 text-xs text-[#52657A]">
                    Dapat menjelajahi peta, menyimpan favorit, menulis ulasan, dan mengatur profil
                    sendiri.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  pendingRole === 'admin'
                    ? 'border-[#3978B8] bg-[#F2F7FD]'
                    : 'border-[#E7ECF2] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name="role-choice"
                  checked={pendingRole === 'admin'}
                  onChange={() => setPendingRole('admin')}
                  className="mt-1 accent-[#163A5F]"
                />
                <div>
                  <p className="text-sm font-semibold text-[#163A5F]">Administrator</p>
                  <p className="mt-0.5 text-xs text-[#52657A]">
                    Akses penuh Dashboard Admin: mengelola lokasi, kategori, moderasi ulasan,
                    pengguna, dan pengaturan sistem.
                  </p>
                </div>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                className="h-10 rounded-full border border-[#DCE6F2] px-4 text-xs font-semibold text-[#52657A] hover:bg-[#F7F9FC]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#163A5F] px-5 text-xs font-semibold text-white hover:bg-[#0E2947] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Simpan Peran
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Account Status (Active / Suspended / Banned) */}
      {statusTarget && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-[#0E2947]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setStatusTarget(null)}
        >
          <form
            onSubmit={(e) => void handleSaveStatus(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E2EAF3] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#163A5F]">Kelola Status Akun</h2>
                <p className="mt-0.5 text-xs text-[#52657A]">
                  {statusTarget.fullName} ({statusTarget.email || statusTarget.uid})
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => setStatusTarget(null)}
                className="rounded-full p-1.5 text-[#8492A6] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              {[
                {
                  key: 'active' as const,
                  title: 'Aktifkan Akun',
                  desc: 'Pengguna dapat login kembali dan memakai seluruh fitur sesuai perannya.',
                },
                {
                  key: 'suspended' as const,
                  title: 'Nonaktifkan Sementara',
                  desc: 'Akses login & interaksi dihentikan sementara hingga batas tanggal berakhir atau diaktifkan ulang.',
                },
                {
                  key: 'banned' as const,
                  title: 'Nonaktifkan Permanen',
                  desc: 'Akun diblokir permanen dari login, favorit, dan ulasan sampai dibuka manual oleh admin.',
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    pendingStatus === opt.key
                      ? opt.key === 'banned'
                        ? 'border-[#DC5555] bg-[#FEF2F2]'
                        : opt.key === 'suspended'
                          ? 'border-[#D97706] bg-[#FFFBEB]'
                          : 'border-[#239B75] bg-[#ECFDF5]'
                      : 'border-[#E7ECF2] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="status-choice"
                    checked={pendingStatus === opt.key}
                    onChange={() => setPendingStatus(opt.key)}
                    className="mt-1 accent-[#163A5F]"
                  />
                  <div>
                    <p className="text-xs font-bold text-[#172B40]">{opt.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#52657A]">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            {pendingStatus === 'suspended' && (
              <div className="mt-4">
                <label htmlFor="suspend-until" className="block text-xs font-semibold text-[#172B40]">
                  Berlaku Sampai (Opsional)
                </label>
                <input
                  id="suspend-until"
                  type="date"
                  value={suspendUntil}
                  onChange={(e) => setSuspendUntil(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 text-xs text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {(pendingStatus === 'suspended' || pendingStatus === 'banned') && (
              <div className="mt-4">
                <label htmlFor="suspend-reason" className="block text-xs font-semibold text-[#172B40]">
                  Alasan Penonaktifan *
                </label>
                <textarea
                  id="suspend-reason"
                  rows={3}
                  maxLength={300}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Contoh: Aktivitas spam ulasan atau permintaan pemilik akun."
                  className="mt-1.5 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3 text-xs text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusTarget(null)}
                className="h-10 rounded-full border border-[#DCE6F2] px-4 text-xs font-semibold text-[#52657A] hover:bg-[#F7F9FC]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold text-white disabled:opacity-60 ${
                  pendingStatus === 'banned'
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : pendingStatus === 'suspended'
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#163A5F] hover:bg-[#0E2947]'
                }`}
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Terapkan Status
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Safe Password Recovery */}
      {recoveryTarget && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-[#0E2947]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setRecoveryTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E2EAF3] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#163A5F]">Pemulihan Akses Akun</h2>
                <p className="mt-0.5 text-xs text-[#52657A]">{recoveryTarget.fullName}</p>
              </div>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => setRecoveryTarget(null)}
                className="rounded-full p-1.5 text-[#8492A6] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Email Akun</span>
                <span className="break-all text-right font-semibold text-[#172B40]">
                  {recoveryTarget.email}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Metode Login</span>
                <span className="font-semibold text-[#163A5F]">
                  {formatProviderLabel(recoveryTarget.provider)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">Kata Sandi</span>
                <span className="italic text-[#64748B]">Terenkripsi (tidak dapat dilihat)</span>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#52657A]">
              {recoveryTarget.provider === 'google'
                ? 'Akun ini masuk menggunakan Google (Gmail). Pemilik akun cukup login kembali melalui tombol Google. Anda tetap dapat mengirim tautan reset bila pemilik ingin menambahkan kata sandi email.'
                : 'Klik tombol di bawah untuk mengirim tautan resmi atur ulang kata sandi langsung ke email pemilik akun melalui Firebase Authentication.'}
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecoveryTarget(null)}
                className="h-10 rounded-full border border-[#DCE6F2] px-4 text-xs font-semibold text-[#52657A] hover:bg-[#F7F9FC]"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSendRecoveryEmail()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#163A5F] px-5 text-xs font-semibold text-white hover:bg-[#0E2947] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mail className="h-3.5 w-3.5" />
                )}
                Kirim Link Reset Sandi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
