import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  PlusCircle,
  Settings,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const sidebarItems = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/lokasi', label: 'Data Lokasi', icon: MapPin, end: false },
  { to: '/admin/tambah', label: 'Tambah Lokasi', icon: PlusCircle, end: false },
  { to: '/admin/kategori', label: 'Kategori', icon: Tags, end: false },
  { to: '/admin/ulasan', label: 'Ulasan', icon: MessageSquare, end: false },
  { to: '/admin/pengguna', label: 'Pengguna', icon: Users, end: false },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings, end: false },
];

export function AdminLayout() {
  const { user, profile, authReady, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] text-sm text-[#52657A]">
        Memeriksa sesi administrator...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#172B40]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[700] bg-[#163A5F]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-[750] flex w-[256px] flex-col border-r border-[#E7ECF2] bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E7ECF2] px-5">
          <Link to="/admin" aria-label="SIG Jepara Admin Dashboard" className="flex items-center gap-2">
            <img
              src="/assets/sig-jepara-logo.png"
              alt="SIG Jepara"
              className="h-8 w-auto object-contain"
            />
          </Link>
          <button
            type="button"
            aria-label="Tutup sidebar"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-[#8492A6] hover:bg-[#F7F9FC] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Menu administrator" className="flex-1 space-y-1 overflow-y-auto p-3">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#163A5F] text-white'
                      : 'text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#E7ECF2] p-3">
          <div className="mb-2 flex items-center gap-2.5 px-3 py-1">
            {profile?.photoUrl || user.photoURL ? (
              <img
                src={profile?.photoUrl || user.photoURL || ''}
                alt={profile?.fullName || user.displayName || 'Admin'}
                className="h-8 w-8 shrink-0 rounded-full border border-[#E7ECF2] object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#163A5F] text-xs font-bold text-white">
                {(profile?.fullName || user.displayName || user.email || 'A')[0].toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#163A5F]">
                {profile?.fullName || user.displayName || 'Administrator'}
              </p>
              <p className="truncate text-[11px] text-[#8492A6]">{user.email}</p>
            </div>
          </div>
          <Link
            to="/peta"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#52657A] hover:bg-[#F7F9FC] hover:text-[#163A5F]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Lihat Peta Publik
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-0.5 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#DC5555] hover:bg-[#DC5555]/5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-[500] flex h-16 items-center justify-between gap-4 border-b border-[#E7ECF2] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Buka menu sidebar"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7ECF2] text-[#163A5F] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium text-[#52657A]">
              Panel Administrator SIG Jepara
            </span>
          </div>
          <Link
            to="/admin/tambah"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#3978B8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2f69a3]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Tambah Lokasi
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
