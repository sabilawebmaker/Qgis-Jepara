import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { PublicHeader } from './components/layout/PublicHeader';
import { PublicFooter } from './components/layout/PublicFooter';
import { AdminLayout } from './components/admin/AdminLayout';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { LocationsListPage } from './pages/LocationsListPage';
import { LocationDetailPage } from './pages/LocationDetailPage';
import { AboutPage } from './pages/AboutPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminLocationsPage } from './pages/admin/AdminLocationsPage';
import { AdminLocationFormPage } from './pages/admin/AdminLocationFormPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

function PublicLayout({ hideFooter = false }: { hideFooter?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9FC]">
      <PublicHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      {!hideFooter && <PublicFooter />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Full-viewport interactive discovery map */}
            <Route element={<PublicLayout hideFooter />}>
              <Route path="/peta" element={<MapPage />} />
            </Route>

            {/* Standard public pages */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/kuliner" element={<LocationsListPage />} />
              <Route path="/tempat/:slug" element={<LocationDetailPage />} />
              <Route path="/kuliner/:slug" element={<LocationDetailPage />} />
              <Route path="/profil" element={<ProfilePage />} />
              <Route path="/tentang" element={<AboutPage />} />
            </Route>

            {/* Standalone split-screen authentication (no navbar/footer) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<LoginPage initialView="register" />} />
            <Route path="/daftar" element={<LoginPage initialView="register" />} />
            <Route path="/verifikasi-email" element={<LoginPage initialView="verify" />} />

            {/* Protected Admin Dashboard */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="lokasi" element={<AdminLocationsPage />} />
              <Route path="tambah" element={<AdminLocationFormPage />} />
              <Route path="edit/:id" element={<AdminLocationFormPage />} />
              <Route path="kategori" element={<AdminCategoriesPage />} />
              <Route path="ulasan" element={<AdminReviewsPage />} />
              <Route path="pengguna" element={<AdminUsersPage />} />
              <Route path="pengaturan" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
