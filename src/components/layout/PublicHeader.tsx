import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { INITIAL_CATEGORIES } from '../../lib/constants';
import { getCategoryIconComponent } from '../../utils/marker-icons';

export function PublicHeader() {
  const { user, profile, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const catRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCatMenuOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-[500] border-b border-[#E7ECF2]/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Brand lockup matching reference */}
        <Link
          to="/"
          aria-label="SIG Jepara — Beranda"
          className="flex shrink-0 items-center transition-opacity hover:opacity-90"
        >
          <img
            src="/assets/sig-jepara-logo.png"
            alt="SIG Jepara"
            className="h-9 w-auto object-contain sm:h-10"
          />
        </Link>

        {/* Center navigation matching reference */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#EAF3FB] font-semibold text-[#163A5F]'
                  : 'text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]'
              }`
            }
          >
            <Home className="h-3.5 w-3.5" />
            Beranda
          </NavLink>

          <NavLink
            to="/peta"
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#EAF3FB] font-semibold text-[#163A5F]'
                  : 'text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]'
              }`
            }
          >
            <Map className="h-3.5 w-3.5" />
            Jelajahi Peta
          </NavLink>

          <div ref={catRef} className="relative">
            <button
              type="button"
              onClick={() => setCatMenuOpen((v) => !v)}
              aria-expanded={catMenuOpen}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium text-[#52657A] transition-colors hover:bg-[#F7F9FC] hover:text-[#163A5F]"
            >
              Kategori
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${catMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {catMenuOpen && (
              <div className="absolute left-0 top-12 z-[600] w-64 rounded-xl border border-[#E7ECF2] bg-white p-2 shadow-xl">
                {INITIAL_CATEGORIES.map((cat) => {
                  const Icon = getCategoryIconComponent(cat.icon);
                  return (
                    <Link
                      key={cat.id}
                      to={`/peta?category=${encodeURIComponent(cat.id)}`}
                      onClick={() => setCatMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#172B40] transition-colors hover:bg-[#F7F9FC]"
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: cat.color }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{cat.name}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <NavLink
            to="/tentang"
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#EAF3FB] font-semibold text-[#163A5F]'
                  : 'text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]'
              }`
            }
          >
            <Info className="h-3.5 w-3.5" />
            Tentang
          </NavLink>
        </nav>

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            to="/peta"
            aria-label="Cari di peta"
            className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#F1F5F9] text-[#163A5F] transition-colors hover:bg-[#EAF3FB] md:inline-flex"
          >
            <Search className="h-4 w-4" />
          </Link>

          <span className="hidden h-5 w-px bg-[#E7ECF2] md:block" aria-hidden="true" />

          {user ? (
            <div ref={userRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full border border-[#E7ECF2] bg-white py-1 pl-1 pr-3 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F7F9FC]"
              >
                {profile?.photoUrl || user.photoURL ? (
                  <img
                    src={profile?.photoUrl || user.photoURL || ''}
                    alt={profile?.fullName || user.displayName || 'Akun'}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#163A5F] text-white">
                    {(profile?.fullName || user.displayName || user.email || 'U')[0].toUpperCase()}
                  </span>
                )}
                <span className="max-w-[110px] truncate">
                  {profile?.fullName || user.displayName || 'Akun'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8492A6]" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-12 z-[600] w-56 rounded-xl border border-[#E7ECF2] bg-white p-1.5 shadow-xl">
                  <div className="border-b border-[#F1F5F9] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#163A5F]">
                      {profile?.fullName || user.displayName}
                    </p>
                    <p className="truncate text-[11px] text-[#8492A6]">{user.email}</p>
                  </div>
                  <Link
                    to="/profil"
                    onClick={() => setUserMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#172B40] hover:bg-[#F7F9FC]"
                  >
                    <Heart className="h-3.5 w-3.5 text-[#3978B8]" />
                    Profil & Favorit
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#163A5F] hover:bg-[#EAF3FB]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-[#163A5F]" />
                      Dashboard Admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-[#F1F5F9] px-3 py-2 text-xs font-medium text-[#DC5555] hover:bg-[#DC5555]/5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/login?mode=register"
                className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold text-[#163A5F] transition-colors hover:bg-[#F7F9FC]"
              >
                Daftar
              </Link>
              <Link
                to="/login"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#163A5F] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#102c48]"
              >
                <UserIcon className="h-3.5 w-3.5" />
                Login
              </Link>
            </div>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7ECF2] text-[#163A5F] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E7ECF2] bg-white px-4 pb-5 pt-3 md:hidden">
          <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
            {[
              { to: '/', label: 'Beranda' },
              { to: '/peta', label: 'Jelajahi Peta' },
              { to: '/kuliner', label: 'Semua Tempat' },
              { to: '/tentang', label: 'Tentang' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive ? 'bg-[#EAF3FB] text-[#163A5F]' : 'text-[#52657A]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {user ? (
              <>
                <Link
                  to="/profil"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#163A5F]"
                >
                  Profil & Favorit
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#EAF3FB] px-3 py-2.5 text-sm font-semibold text-[#163A5F]"
                  >
                    Dashboard Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void handleLogout();
                  }}
                  className="mt-2 rounded-lg border border-[#E7ECF2] px-3 py-2.5 text-left text-sm font-medium text-[#DC5555]"
                >
                  Keluar
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  to="/login?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex justify-center rounded-full border border-[#E7ECF2] px-4 py-2.5 text-sm font-semibold text-[#163A5F]"
                >
                  Daftar
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex justify-center rounded-full bg-[#163A5F] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Login
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
