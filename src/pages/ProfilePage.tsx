import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { LocationImage } from '../components/ui/LocationImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { mapAuthErrorMessage } from '../lib/firebase';
import {
  fetchUserFavorites,
  toggleFavorite,
  uploadUserAvatar,
} from '../lib/firestore-service';
import type { FavoriteRecord, PlaceLocation } from '../types/gis';

type ProfileTab = 'akun' | 'keamanan' | 'favorit';

function formatProviderName(provider: string): string {
  switch (provider) {
    case 'google':
      return 'Google (Gmail)';
    case 'password':
      return 'Email & Password';
    case 'both':
      return 'Google & Email/Password';
    default:
      return 'Standar';
  }
}

export function ProfilePage() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    providerType,
    updateAccountProfile,
    changePassword,
    resetPassword,
    resendVerificationEmail,
    refreshUserVerification,
  } = useAuth();
  const { showToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('akun');

  // Account & Avatar state
  const [fullName, setFullName] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [avatarPreviewError, setAvatarPreviewError] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Verification state
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Favorites state
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(true);

  useEffect(() => {
    setFullName(profile?.fullName || user?.displayName || '');
    setAvatarUrlInput(profile?.photoUrl || user?.photoURL || '');
    setAvatarPreviewError(false);
  }, [profile, user]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    let active = true;
    if (!user) return;
    fetchUserFavorites(user.uid)
      .then((list) => {
        if (active) setFavorites(list);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingFavs(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!authReady) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-[#52657A]">
        Memuat profil...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const currentPhoto = profile?.photoUrl || user.photoURL || '';
  const hasPasswordLogin = providerType === 'password' || providerType === 'both';

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Nama lengkap minimal 2 karakter.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateAccountProfile({ fullName });
      showToast('Nama tampilan berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadUserAvatar(user.uid, file);
      await updateAccountProfile({ photoUrl: url });
      setAvatarPreviewError(false);
      showToast('Foto profil berhasil diunggah.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto profil. Anda dapat menggunakan URL foto HTTPS.',
        'error',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveAvatarUrl = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = avatarUrlInput.trim();
    if (trimmed && !/^https:\/\/.+/i.test(trimmed)) {
      showToast('URL foto harus diawali dengan https://', 'error');
      return;
    }
    setUploadingAvatar(true);
    try {
      await updateAccountProfile({ photoUrl: trimmed });
      setAvatarPreviewError(false);
      setShowUrlField(false);
      showToast(trimmed ? 'Foto profil diperbarui.' : 'Foto profil dihapus.', 'success');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    try {
      await updateAccountProfile({ photoUrl: '' });
      setAvatarUrlInput('');
      setAvatarPreviewError(false);
      showToast('Foto profil berhasil dihapus.', 'info');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setVerifying(true);
    try {
      await resendVerificationEmail();
      setResendCooldown(60);
      showToast('Tautan konfirmasi dikirim ke email Anda. Cek kotak masuk atau Spam.', 'success');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleCheckVerification = async () => {
    setVerifying(true);
    try {
      const ok = await refreshUserVerification();
      showToast(
        ok ? 'Email Anda telah terverifikasi.' : 'Email masih belum diverifikasi.',
        ok ? 'success' : 'info',
      );
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Masukkan kata sandi saat ini terlebih dahulu.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      showToast('Kata sandi baru minimal 6 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi kata sandi baru belum cocok.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!user.email) {
      showToast('Alamat email akun tidak ditemukan.', 'error');
      return;
    }
    setSendingReset(true);
    try {
      await resetPassword(user.email);
      setResetSent(true);
      showToast(`Tautan atur ulang kata sandi dikirim ke ${user.email}.`, 'success');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    } finally {
      setSendingReset(false);
    }
  };

  const handleRemoveFav = async (fav: FavoriteRecord) => {
    try {
      const dummyLoc: PlaceLocation = {
        id: fav.locationId,
        name: fav.locationName,
        slug: fav.locationSlug,
        categoryId: '',
        categoryName: fav.categoryName,
        region: '',
        address: fav.address,
        description: '',
        latitude: 0,
        longitude: 0,
        phone: '',
        website: '',
        openingHours: '',
        imageUrl: fav.imageUrl,
        rating: null,
        ratingCount: 0,
        isFeatured: false,
        isPublished: true,
        createdBy: '',
      };
      await toggleFavorite(user.uid, dummyLoc, true);
      setFavorites((prev) => prev.filter((item) => item.id !== fav.id));
      showToast(`"${fav.locationName}" dihapus dari favorit.`, 'info');
    } catch {
      showToast('Gagal menghapus lokasi favorit.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#163A5F]">
            Profil &amp; Pengaturan Akun
          </h1>
          <p className="mt-1 text-sm text-[#52657A]">
            Kelola foto profil, informasi akun, keamanan kata sandi, dan tempat favorit Anda.
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 rounded-full bg-[#163A5F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#102c48]"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Buka Dashboard Admin
          </Link>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Summary Card */}
        <aside className="rounded-2xl border border-[#E7ECF2] bg-white p-6 lg:col-span-4 lg:self-start">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              {currentPhoto && !avatarPreviewError ? (
                <img
                  src={currentPhoto}
                  alt={fullName || 'Foto profil'}
                  onError={() => setAvatarPreviewError(true)}
                  className="h-24 w-24 rounded-full border-4 border-[#EAF3FB] object-cover shadow-sm"
                />
              ) : (
                <span className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#EAF3FB] bg-[#163A5F] text-3xl font-bold text-white shadow-sm">
                  {(fullName || user.email || 'U')[0].toUpperCase()}
                </span>
              )}

              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Ubah foto profil"
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#3978B8] text-white shadow-sm transition-colors hover:bg-[#163A5F] disabled:opacity-60"
              >
                {uploadingAvatar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleAvatarFileChange(e)}
                className="hidden"
              />
            </div>

            <h2 className="mt-4 text-base font-bold text-[#172B40]">
              {fullName || 'Pengguna SIG Jepara'}
            </h2>
            <p className="mt-0.5 break-all text-xs text-[#64748B]">{user.email}</p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isAdmin ? 'bg-[#163A5F] text-white' : 'bg-[#EAF3FB] text-[#163A5F]'
                }`}
              >
                {isAdmin ? <Shield className="h-3 w-3" /> : <UserIcon className="h-3 w-3" />}
                {isAdmin ? 'Administrator' : 'Pengguna'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  user.emailVerified
                    ? 'bg-[#E8F6F1] text-[#187A5A]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {user.emailVerified ? 'Terverifikasi' : 'Belum Verifikasi'}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-[#F1F5F9] pt-5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Metode Login</span>
              <span className="font-semibold text-[#163A5F]">
                {formatProviderName(providerType)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Favorit Tersimpan</span>
              <span className="font-semibold text-[#163A5F]">{favorites.length} tempat</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Bergabung</span>
              <span className="font-medium text-[#172B40]">
                {profile?.createdAt ? profile.createdAt.toLocaleDateString('id-ID') : '—'}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-[#F1F5F9] pt-5">
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#EAF3FB] text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#D8E9F8] disabled:opacity-60"
            >
              <Camera className="h-3.5 w-3.5" />
              Upload Foto dari Perangkat
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowUrlField((v) => !v)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#DCE6F2] text-[11px] font-semibold text-[#52657A] hover:bg-[#F7F9FC]"
              >
                <Link2 className="h-3.5 w-3.5" />
                Pakai URL
              </button>
              {currentPhoto && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#FECACA] text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Foto
                </button>
              )}
            </div>

            {showUrlField && (
              <form onSubmit={(e) => void handleSaveAvatarUrl(e)} className="mt-2 space-y-2">
                <input
                  type="url"
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="https://contoh.com/foto-profil.jpg"
                  className="h-10 w-full rounded-xl border border-[#DCE6F2] bg-[#F7F9FC] px-3 text-xs text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={uploadingAvatar}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#163A5F] text-[11px] font-semibold text-white hover:bg-[#0E2947] disabled:opacity-60"
                >
                  Simpan URL Foto
                </button>
              </form>
            )}
          </div>
        </aside>

        {/* Right Tabs Content */}
        <section className="space-y-5 lg:col-span-8">
          {/* Tabs Navigation */}
          <div
            role="tablist"
            aria-label="Pengaturan profil"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#E7ECF2] bg-white p-1.5"
          >
            {[
              { id: 'akun' as const, label: 'Pengaturan Akun', icon: UserIcon },
              { id: 'keamanan' as const, label: 'Sandi & Keamanan', icon: Lock },
              { id: 'favorit' as const, label: `Favorit (${favorites.length})`, icon: Heart },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#163A5F] text-white'
                      : 'text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB: PENGATURAN AKUN */}
          {activeTab === 'akun' && (
            <div className="space-y-5 rounded-2xl border border-[#E7ECF2] bg-white p-6">
              <div>
                <h2 className="text-base font-bold text-[#163A5F]">Informasi Dasar Akun</h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Perubahan nama tampilan dan foto profil akan langsung tersinkron di seluruh
                  halaman SIG Jepara.
                </p>
              </div>

              {!user.emailVerified && (
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-4">
                  <p className="text-xs font-semibold text-[#92400E]">
                    Email Anda belum terverifikasi
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#92400E]/90">
                    Buka tautan konfirmasi yang dikirim ke <strong>{user.email}</strong> (periksa
                    folder Spam/Promosi jika belum muncul).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={verifying || resendCooldown > 0}
                      onClick={() => void handleResendVerification()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#B45309] px-4 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {resendCooldown > 0
                        ? `Kirim Ulang (${resendCooldown} dtk)`
                        : 'Kirim Link Konfirmasi'}
                    </button>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => void handleCheckVerification()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#F59E0B]/50 bg-white px-4 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`} />
                      Cek Status
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => void handleSaveName(e)} className="space-y-4">
                <div>
                  <label htmlFor="profile-name" className="block text-xs font-semibold text-[#172B40]">
                    Nama Tampilan
                  </label>
                  <div className="relative mt-1.5">
                    <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
                    <input
                      id="profile-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={120}
                      className="h-11 w-full rounded-xl border border-[#DCE6F2] bg-[#F7F9FC] pl-10 pr-4 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-email" className="block text-xs font-semibold text-[#172B40]">
                    Alamat Email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
                    <input
                      id="profile-email"
                      type="email"
                      value={user.email || ''}
                      disabled
                      className="h-11 w-full cursor-not-allowed rounded-xl border border-[#E7ECF2] bg-[#F1F5F9] pl-10 pr-4 text-sm text-[#64748B]"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#163A5F] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#0E2947] disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB: SANDI & KEAMANAN */}
          {activeTab === 'keamanan' && (
            <div className="space-y-5">
              {/* Change Password Form */}
              <div className="rounded-2xl border border-[#E7ECF2] bg-white p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3FB] text-[#163A5F]">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#163A5F]">Ganti Kata Sandi</h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {hasPasswordLogin
                        ? 'Perbarui kata sandi akun email Anda secara berkala agar tetap aman.'
                        : 'Akun Anda saat ini masuk menggunakan Google (Gmail).'}
                    </p>
                  </div>
                </div>

                {hasPasswordLogin ? (
                  <form onSubmit={(e) => void handleChangePassword(e)} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="pw-current" className="block text-xs font-semibold text-[#172B40]">
                        Kata Sandi Saat Ini
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="pw-current"
                          type={showCurrentPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Masukkan kata sandi lama"
                          className="h-11 w-full rounded-xl border border-[#DCE6F2] bg-[#F7F9FC] pl-4 pr-11 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={showCurrentPw ? 'Sembunyikan sandi lama' : 'Tampilkan sandi lama'}
                          onClick={() => setShowCurrentPw((v) => !v)}
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] hover:bg-[#EAF3FB]"
                        >
                          {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pw-new" className="block text-xs font-semibold text-[#172B40]">
                          Kata Sandi Baru
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="pw-new"
                            type={showNewPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Minimal 6 karakter"
                            className="h-11 w-full rounded-xl border border-[#DCE6F2] bg-[#F7F9FC] pl-4 pr-11 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label={showNewPw ? 'Sembunyikan sandi baru' : 'Tampilkan sandi baru'}
                            onClick={() => setShowNewPw((v) => !v)}
                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] hover:bg-[#EAF3FB]"
                          >
                            {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="pw-confirm" className="block text-xs font-semibold text-[#172B40]">
                          Ulangi Kata Sandi Baru
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="pw-confirm"
                            type={showConfirmPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Konfirmasi sandi baru"
                            className="h-11 w-full rounded-xl border border-[#DCE6F2] bg-[#F7F9FC] pl-4 pr-11 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label={
                              showConfirmPw
                                ? 'Sembunyikan konfirmasi sandi'
                                : 'Tampilkan konfirmasi sandi'
                            }
                            onClick={() => setShowConfirmPw((v) => !v)}
                            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] hover:bg-[#EAF3FB]"
                          >
                            {showConfirmPw ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-[#163A5F] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#0E2947] disabled:opacity-60"
                    >
                      {savingPassword ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                      {savingPassword ? 'Memperbarui...' : 'Simpan Kata Sandi Baru'}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-4 text-xs leading-relaxed text-[#52657A]">
                    Akun Anda terhubung dengan <strong>Google ({user.email})</strong> sehingga kata
                    sandi dikelola langsung oleh keamanan akun Google. Jika ingin menambahkan opsi
                    login pakai kata sandi email, gunakan tombol <strong>Kirim Link Reset</strong> di
                    bawah (pastikan metode Email/Password telah aktif di Firebase Console).
                  </div>
                )}
              </div>

              {/* Forgot Password / Reset Link Card */}
              <div className="rounded-2xl border border-[#E7ECF2] bg-white p-6">
                <h2 className="text-base font-bold text-[#163A5F]">Lupa Kata Sandi?</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#52657A]">
                  Kami dapat mengirimkan tautan pemulihan kata sandi resmi langsung ke alamat email
                  Anda (<strong>{user.email}</strong>).
                </p>

                {resetSent && (
                  <div className="mt-4 rounded-xl border border-[#239B75]/30 bg-[#ECFDF5] p-3.5 text-xs leading-relaxed text-[#065F46]">
                    Permintaan reset telah dikirim ke <strong>{user.email}</strong>. Periksa kotak
                    masuk, folder <strong>Spam</strong>, atau <strong>Promosi</strong> dari pengirim
                    Firebase.
                  </div>
                )}

                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleSendResetLink()}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-[#DCE6F2] bg-white px-5 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F4F8FD] disabled:opacity-60"
                >
                  {sendingReset ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mail className="h-3.5 w-3.5 text-[#3978B8]" />
                  )}
                  Kirim Link Reset Kata Sandi ke Gmail
                </button>
              </div>
            </div>
          )}

          {/* TAB: FAVORIT */}
          {activeTab === 'favorit' && (
            <div className="rounded-2xl border border-[#E7ECF2] bg-white p-6">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#163A5F]">
                <Heart className="h-4 w-4 text-[#DC5555]" />
                Tempat Favorit Tersimpan ({favorites.length})
              </h2>

              {loadingFavs ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-20 animate-pulse rounded-xl bg-[#F1F5F9]" />
                  ))}
                </div>
              ) : favorites.length === 0 ? (
                <div className="mt-5 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-8 text-center">
                  <p className="text-sm font-semibold text-[#172B40]">Belum Ada Lokasi Favorit</p>
                  <p className="mt-1 text-xs text-[#8492A6]">
                    Jelajahi peta interaktif dan klik ikon hati untuk menyimpan tempat pilihan Anda.
                  </p>
                  <Link
                    to="/peta"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#163A5F] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Jelajahi Peta
                  </Link>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#F1F5F9]">
                  {favorites.map((fav) => (
                    <div key={fav.id} className="flex items-center gap-3.5 py-3.5">
                      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#EAF3FB]">
                        <LocationImage
                          src={fav.imageUrl}
                          alt={fav.locationName}
                          category={fav.categoryName}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/tempat/${encodeURIComponent(fav.locationSlug)}`}
                          className="truncate text-sm font-bold text-[#172B40] hover:text-[#3978B8]"
                        >
                          {fav.locationName}
                        </Link>
                        <p className="mt-0.5 text-xs font-medium text-[#3978B8]">
                          {fav.categoryName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#8492A6]">
                          {fav.address || 'Kabupaten Jepara'}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus ${fav.locationName} dari favorit`}
                        onClick={() => void handleRemoveFav(fav)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#8492A6] hover:border-[#DC5555]/40 hover:text-[#DC5555]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
