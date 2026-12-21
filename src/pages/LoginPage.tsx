import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';
import { AuthMapIllustration } from '../components/auth/AuthMapIllustration';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ADMIN_BOOTSTRAP_EMAIL } from '../lib/constants';
import { mapAuthErrorMessage } from '../lib/firebase';

type AuthView = 'login' | 'register' | 'forgot' | 'verify' | 'verified';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px] shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function EnvelopeIllustration() {
  return (
    <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-[#EAF3FB]">
      <svg viewBox="0 0 80 80" fill="none" className="h-16 w-16" aria-hidden="true">
        <rect x="10" y="20" width="60" height="42" rx="8" fill="#FFFFFF" stroke="#163A5F" strokeWidth="2.5" />
        <path d="M13 24 L40 45 L67 24" stroke="#3978B8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="62" cy="22" r="10" fill="#163A5F" />
        <path d="M58 22 L61 25 L66.5 19.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function LoginPage({ initialView }: { initialView?: 'login' | 'register' | 'verify' }) {
  const {
    user,
    authReady,
    isAdmin,
    blockedNotice,
    clearBlockedNotice,
    loginWithGoogle,
    loginWithEmail,
    registerAccount,
    resetPassword,
    resendVerificationEmail,
    refreshUserVerification,
    logout,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const resolveView = (): AuthView => {
    if (initialView === 'verify' || searchParams.get('mode') === 'verify') return 'verify';
    if (initialView === 'register' || searchParams.get('mode') === 'register') return 'register';
    return 'login';
  };

  const [view, setView] = useState<AuthView>(resolveView);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [verifyEmailTarget, setVerifyEmailTarget] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    const next = resolveView();
    if (next !== view && view !== 'verify' && view !== 'verified' && view !== 'forgot') {
      setView(next);
      setErrorMsg('');
      setInfoMsg('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialView, searchParams]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!authReady || !user) return;
    if (!user.emailVerified && view !== 'verified') {
      setVerifyEmailTarget(user.email || email);
      setView('verify');
    }
  }, [authReady, user, view, email]);

  if (authReady && user && user.emailVerified && view !== 'verified') {
    return <Navigate to={isAdmin ? '/admin' : '/profil'} replace />;
  }

  const switchView = (next: AuthView) => {
    setView(next);
    setErrorMsg('');
    setInfoMsg('');
    clearBlockedNotice();
    setResetSent(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next === 'login') {
      navigate('/login', { replace: true });
    } else if (next === 'register') {
      navigate('/login?mode=register', { replace: true });
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Mohon masukkan email dan password Anda.');
      return;
    }
    setLoading(true);
    try {
      const signedUser = await loginWithEmail(email, password);
      if (!signedUser.emailVerified) {
        setVerifyEmailTarget(signedUser.email || email.trim());
        setView('verify');
        setInfoMsg('Email Anda belum diverifikasi. Periksa kotak masuk atau kirim ulang tautan verifikasi.');
        return;
      }
      showToast('Berhasil masuk ke SIG Jepara.', 'success');
      navigate(signedUser.email === ADMIN_BOOTSTRAP_EMAIL ? '/admin' : '/');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password belum sama dengan password.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Setujui Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const createdUser = await registerAccount(fullName, email, password);
      setVerifyEmailTarget(createdUser.email || email.trim());
      setResendCooldown(60);
      setView('verify');
      showToast('Akun dibuat. Tautan verifikasi dikirim ke email Anda.', 'success');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Masukkan alamat email terdaftar yang valid.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(email);
      setResetSent(true);
      setInfoMsg(`Tautan atur ulang password telah dikirim ke ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await loginWithGoogle();
      showToast('Berhasil masuk ke SIG Jepara.', 'success');
      navigate('/profil');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await resendVerificationEmail();
      setResendCooldown(60);
      setInfoMsg('Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder spam.');
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      const verified = await refreshUserVerification();
      if (verified) {
        setView('verified');
        showToast('Email berhasil diverifikasi.', 'success');
      } else {
        setInfoMsg('Status email belum terverifikasi. Silakan klik tautan di email Anda terlebih dahulu.');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLoginFromVerify = async () => {
    setLoading(true);
    try {
      if (user && !user.emailVerified) {
        await logout();
      }
      switchView('login');
    } finally {
      setLoading(false);
    }
  };

  const targetDisplayEmail = verifyEmailTarget || user?.email || email || 'email@anda.com';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#EEF3F9] lg:grid lg:grid-cols-[47%_53%]">
      {/* Left Panel: Navy Geographic Showcase */}
      <aside className="relative flex flex-col justify-between bg-[#0E2947] px-6 py-7 text-white sm:px-10 lg:min-h-screen lg:px-12 lg:py-10">
        {/* Subtle geometric radial tint (flat/restrained, no neon) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(57,120,184,0.22),transparent_48%),radial-gradient(circle_at_85%_90%,rgba(56,189,248,0.14),transparent_42%)]"
        />

        {/* Top brand bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center rounded-2xl bg-white px-3.5 py-2 shadow-sm transition-transform duration-150 hover:scale-[1.01]"
            aria-label="Kembali ke beranda SIG Jepara"
          >
            <img
              src="/assets/sig-jepara-logo.png"
              alt="SIG Jepara"
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Beranda
          </Link>
        </div>

        {/* Center geographic illustration (full on desktop, hidden/compact on small phones) */}
        <div className="relative z-10 my-7 hidden sm:block lg:my-8">
          <AuthMapIllustration />
        </div>

        {/* Bottom headline & concise description */}
        <div className="relative z-10 mt-6 sm:mt-0 lg:max-w-[500px]">
          <h2 className="text-balance text-2xl font-bold leading-tight tracking-tight text-white sm:text-[28px] lg:text-[32px]">
            Jelajahi Jepara, Temukan Tempat Menarik.
          </h2>
          <p className="mt-2.5 max-w-[46ch] text-sm leading-relaxed text-[#CBDDF0]">
            Platform informasi geografis interaktif untuk menemukan destinasi wisata, pantai, kuliner, landmark, dan fasilitas publik di Kabupaten Jepara secara akurat.
          </p>
          <p className="mt-4 flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-[#93B8DB]">
            <span>Kabupaten Jepara, Jawa Tengah</span>
            <span aria-hidden="true">·</span>
            <span>WGS84 EPSG:4326</span>
          </p>
        </div>
      </aside>

      {/* Right Panel: Centered White SaaS Card */}
      <main className="relative flex items-center justify-center px-4 py-8 sm:px-8 lg:min-h-screen lg:px-14 lg:py-12">
        <div className="w-full max-w-[460px] rounded-[24px] border border-[#E2EAF3] bg-white p-7 shadow-[0_18px_50px_-24px_rgba(14,41,71,0.18)] sm:p-10">
          {/* Card top logo mirroring reference */}
          <div className="flex justify-center">
            <Link to="/" aria-label="SIG Jepara" className="inline-flex items-center">
              <img
                src="/assets/sig-jepara-logo.png"
                alt="SIG Jepara"
                className="h-9 w-auto object-contain"
              />
            </Link>
          </div>

          {/* Feedback messages */}
          {blockedNotice && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#DC5555]/40 bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]"
            >
              <p className="font-bold">
                {blockedNotice.status === 'banned'
                  ? 'Akun Anda Dinonaktifkan Permanen'
                  : `Akun Anda Dinonaktifkan Sementara${
                      blockedNotice.until ? ` (hingga ${blockedNotice.until})` : ''
                    }`}
              </p>
              {blockedNotice.reason && (
                <p className="mt-1">Alasan: {blockedNotice.reason}</p>
              )}
              <p className="mt-1 text-[11px] text-[#7F1D1D]">
                Hubungi administrator SIG Jepara bila Anda memerlukan bantuan pemulihan akun.
              </p>
            </div>
          )}
          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#DC5555]/30 bg-[#FEF2F2] px-4 py-3 text-xs font-medium leading-relaxed text-[#B91C1C]"
            >
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-[#239B75]/30 bg-[#ECFDF5] px-4 py-3 text-xs font-medium leading-relaxed text-[#065F46]"
            >
              {infoMsg}
            </div>
          )}

          {/* VIEW: LOGIN */}
          {view === 'login' && (
            <div className="mt-6">
              <div className="text-center">
                <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-[#0E2947]">
                  Selamat Datang Kembali
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6E82]">
                  Masuk untuk menjelajahi berbagai lokasi menarik di Kabupaten Jepara.
                </p>
              </div>

              <form onSubmit={(e) => void handleLoginSubmit(e)} className="mt-7 space-y-4">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] px-5 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className="text-xs font-semibold text-[#172B40]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchView('forgot')}
                      className="text-xs font-semibold text-[#3978B8] transition-colors hover:text-[#163A5F] hover:underline"
                    >
                      Lupa password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Masukkan password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] pl-5 pr-12 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E2947] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Masuk
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-[#E5ECF3]" aria-hidden="true" />
                <span className="text-xs font-medium text-[#7A8C9F]">atau masuk dengan</span>
                <span className="h-px flex-1 bg-[#E5ECF3]" aria-hidden="true" />
              </div>

              <button
                type="button"
                disabled={loading || googleLoading}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#D8E2EC] bg-white px-5 text-sm font-semibold text-[#172B40] transition-colors hover:border-[#B6CBE0] hover:bg-[#F7FAFD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/30 disabled:opacity-60"
              >
                {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />}
                Login dengan Google
              </button>

              <p className="mt-6 text-center text-xs text-[#64748B]">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => switchView('register')}
                  className="font-semibold text-[#163A5F] underline-offset-2 hover:text-[#3978B8] hover:underline"
                >
                  Daftar sekarang
                </button>
              </p>
            </div>
          )}

          {/* VIEW: REGISTER */}
          {view === 'register' && (
            <div className="mt-6">
              <div className="text-center">
                <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight text-[#0E2947]">
                  Buat Akun Baru
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6E82]">
                  Daftar untuk menyimpan lokasi favorit dan menulis ulasan di SIG Jepara.
                </p>
              </div>

              <form onSubmit={(e) => void handleRegisterSubmit(e)} className="mt-6 space-y-3.5">
                <div>
                  <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                    Nama Lengkap
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Nama lengkap Anda"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] px-5 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] px-5 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                  />
                </div>

                <div>
                  <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Minimal 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] pl-5 pr-12 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                    Konfirmasi Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Ulangi password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] pl-5 pr-12 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                    />
                    <button
                      type="button"
                      aria-label={
                        showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'
                      }
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#EAF3FB] hover:text-[#163A5F]"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs leading-relaxed text-[#5B6E82]">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] text-[#163A5F] focus:ring-[#3978B8]"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="font-semibold text-[#3978B8] underline-offset-2 hover:underline"
                    >
                      Syarat &amp; Ketentuan
                    </button>{' '}
                    dan{' '}
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="font-semibold text-[#3978B8] underline-offset-2 hover:underline"
                    >
                      Kebijakan Privasi
                    </button>{' '}
                    SIG Jepara.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E2947] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Buat Akun
                </button>
              </form>

              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-[#E5ECF3]" aria-hidden="true" />
                <span className="text-xs font-medium text-[#7A8C9F]">atau daftar dengan</span>
                <span className="h-px flex-1 bg-[#E5ECF3]" aria-hidden="true" />
              </div>

              <button
                type="button"
                disabled={loading || googleLoading}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#D8E2EC] bg-white px-5 text-sm font-semibold text-[#172B40] transition-colors hover:border-[#B6CBE0] hover:bg-[#F7FAFD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/30 disabled:opacity-60"
              >
                {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />}
                Daftar dengan Google
              </button>

              <p className="mt-5 text-center text-xs text-[#64748B]">
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="font-semibold text-[#163A5F] underline-offset-2 hover:text-[#3978B8] hover:underline"
                >
                  Masuk sekarang
                </button>
              </p>
            </div>
          )}

          {/* VIEW: FORGOT PASSWORD */}
          {view === 'forgot' && (
            <div className="mt-6">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FB] text-[#163A5F]">
                <Mail className="h-6 w-6" />
              </div>
              <div className="text-center">
                <h1 className="text-2xl font-bold tracking-tight text-[#0E2947]">
                  Lupa Password?
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6E82]">
                  {resetSent
                    ? 'Periksa kotak masuk email Anda untuk mengatur ulang password akun SIG Jepara.'
                    : 'Masukkan alamat email terdaftar dan kami akan mengirim tautan atur ulang password.'}
                </p>
              </div>

              {!resetSent && (
                <form onSubmit={(e) => void handleForgotSubmit(e)} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#172B40]">
                      Email Terdaftar
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12 w-full rounded-full border border-[#D8E2EC] bg-[#F9FBFD] px-5 text-sm text-[#172B40] placeholder:text-[#94A3B8] transition-colors focus:border-[#3978B8] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3978B8]/25"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E2947] disabled:opacity-60"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Kirim Tautan Reset
                  </button>
                </form>
              )}

              <div className="mt-4 rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3.5 text-left text-[11px] leading-relaxed text-[#52657A]">
                <p className="font-semibold text-[#163A5F]">Tidak menerima email di Gmail?</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>
                    Periksa folder <strong>Spam</strong> atau <strong>Promosi</strong> (cari pengirim{' '}
                    <span className="font-mono">firebaseapp.com</span>).
                  </li>
                  <li>
                    Jika sebelumnya masuk dengan <strong>Google</strong>, gunakan tombol{' '}
                    <em>Login dengan Google</em>.
                  </li>
                  <li>
                    Pastikan metode <strong>Email/Password</strong> sudah diaktifkan di Firebase
                    Console agar tautan reset &amp; verifikasi terkirim.
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => switchView('login')}
                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[#D8E2EC] bg-white px-5 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F7FAFD]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Login
              </button>
            </div>
          )}

          {/* VIEW: EMAIL VERIFICATION */}
          {view === 'verify' && (
            <div className="mt-6 text-center">
              <EnvelopeIllustration />
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#0E2947]">
                Verifikasi Email Anda
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6E82]">
                Kami telah mengirim tautan konfirmasi ke alamat email berikut:
              </p>
              <p className="mt-2 break-all font-mono text-sm font-semibold text-[#163A5F]">
                {targetDisplayEmail}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                Buka email tersebut lalu klik tautan verifikasi. Jika belum terlihat, periksa folder Spam atau Promosi.
              </p>

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleCheckVerification()}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E2947] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Saya Sudah Verifikasi
                </button>

                <button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={() => void handleResendVerification()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#D8E2EC] bg-white px-5 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F7FAFD] disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {resendCooldown > 0
                    ? `Kirim Ulang Email (${resendCooldown} dtk)`
                    : 'Kirim Ulang Email'}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleBackToLoginFromVerify()}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 text-xs font-semibold text-[#5B6E82] transition-colors hover:text-[#163A5F]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Kembali ke Login
                </button>
              </div>
            </div>
          )}

          {/* VIEW: EMAIL VERIFIED SUCCESS */}
          {view === 'verified' && (
            <div className="mt-6 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#E8F6F1] text-[#239B75]">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#0E2947]">
                Email Berhasil Diverifikasi
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6E82]">
                Akun SIG Jepara Anda sudah aktif. Sekarang Anda dapat menyimpan tempat favorit, mengirim ulasan, dan menjelajahi peta Kabupaten Jepara.
              </p>

              <button
                type="button"
                onClick={() => navigate(isAdmin ? '/admin' : '/')}
                className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#163A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#0E2947]"
              >
                Masuk ke SIG Jepara
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Terms & Privacy Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-[#0E2947]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2EAF3] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="legal-modal-title" className="text-lg font-bold text-[#0E2947]">
                {legalModal === 'terms' ? 'Syarat & Ketentuan' : 'Kebijakan Privasi'}
              </h2>
              <button
                type="button"
                aria-label="Tutup dialog"
                onClick={() => setLegalModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0E2947]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {legalModal === 'terms' ? (
              <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#52657A]">
                <p>
                  Pengguna SIG Jepara dapat mengakses peta interaktif secara gratis serta membuat akun untuk menyimpan tempat favorit dan menulis ulasan destinasi.
                </p>
                <p>
                  Setiap ulasan yang dikirim wajib bersifat sopan, akurat, dan tidak mengandung spam atau promosi yang tidak relevan. Seluruh ulasan dapat melalui proses moderasi administrator.
                </p>
                <p>
                  Pendaftaran publik hanya memberikan hak akses pengguna standar. Akses panel administrator dikelola secara khusus oleh pengelola sistem.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#52657A]">
                <p>
                  SIG Jepara hanya menyimpan data dasar akun (nama tampilan, email verifikasi, lokasi favorit, dan ulasan yang Anda kirimkan) menggunakan layanan autentikasi serta database Firebase.
                </p>
                <p>
                  Data lokasi GPS perangkat pada fitur navigasi diproses langsung di browser untuk menghitung rute dan tidak disimpan ke server kami.
                </p>
                <p>
                  Anda dapat memperbarui nama tampilan atau menghapus tempat favorit kapan saja melalui halaman Profil.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#163A5F] px-5 text-sm font-semibold text-white hover:bg-[#0E2947]"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
