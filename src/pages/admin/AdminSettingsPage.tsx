import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_APP_SETTINGS } from '../../lib/constants';
import { fetchSettings, saveSettings } from '../../lib/firestore-service';

export function AdminSettingsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [regionName, setRegionName] = useState(DEFAULT_APP_SETTINGS.regionName);
  const [defaultLatitude, setDefaultLatitude] = useState(DEFAULT_APP_SETTINGS.defaultLatitude);
  const [defaultLongitude, setDefaultLongitude] = useState(DEFAULT_APP_SETTINGS.defaultLongitude);
  const [defaultZoom, setDefaultZoom] = useState(DEFAULT_APP_SETTINGS.defaultZoom);
  const [researchNote, setResearchNote] = useState(DEFAULT_APP_SETTINGS.researchNote);
  const [developerName, setDeveloperName] = useState(DEFAULT_APP_SETTINGS.developerName);
  const [institution, setInstitution] = useState(DEFAULT_APP_SETTINGS.institution);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings().then((s) => {
      setRegionName(s.regionName);
      setDefaultLatitude(s.defaultLatitude);
      setDefaultLongitude(s.defaultLongitude);
      setDefaultZoom(s.defaultZoom);
      setResearchNote(s.researchNote);
      setDeveloperName(s.developerName);
      setInstitution(s.institution);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveSettings(
        {
          regionName,
          defaultLatitude,
          defaultLongitude,
          defaultZoom,
          researchNote,
          developerName,
          institution,
        },
        {
          uid: user.uid,
          name: profile?.fullName || user.displayName || 'Administrator',
        },
      );
      showToast('Pengaturan SIG Jepara berhasil disimpan.', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#163A5F]">Pengaturan Sistem</h1>
        <p className="mt-1 text-sm text-[#52657A]">
          Atur titik pusat peta default, identitas pengembang, dan catatan metodologi SIG Jepara.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-[#E7ECF2] bg-white p-6">
        <div>
          <label htmlFor="set-region" className="block text-xs font-semibold text-[#172B40]">
            Wilayah Pemetaan
          </label>
          <input
            id="set-region"
            type="text"
            value={regionName}
            onChange={(e) => setRegionName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="set-lat" className="block text-xs font-semibold text-[#172B40]">
              Latitude Pusat
            </label>
            <input
              id="set-lat"
              type="number"
              step="0.0001"
              value={defaultLatitude}
              onChange={(e) => setDefaultLatitude(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-lng" className="block text-xs font-semibold text-[#172B40]">
              Longitude Pusat
            </label>
            <input
              id="set-lng"
              type="number"
              step="0.0001"
              value={defaultLongitude}
              onChange={(e) => setDefaultLongitude(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-zoom" className="block text-xs font-semibold text-[#172B40]">
              Zoom Default
            </label>
            <input
              id="set-zoom"
              type="number"
              min="8"
              max="18"
              value={defaultZoom}
              onChange={(e) => setDefaultZoom(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-note" className="block text-xs font-semibold text-[#172B40]">
            Catatan Metodologi
          </label>
          <textarea
            id="set-note"
            rows={3}
            value={researchNote}
            onChange={(e) => setResearchNote(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm text-[#172B40] focus:border-[#3978B8] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="set-dev" className="block text-xs font-semibold text-[#172B40]">
              Nama Pengembang
            </label>
            <input
              id="set-dev"
              type="text"
              value={developerName}
              onChange={(e) => setDeveloperName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-inst" className="block text-xs font-semibold text-[#172B40]">
              Instansi / Mata Kuliah
            </label>
            <input
              id="set-inst"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#163A5F] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#102c48] disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>

      <div className="rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-5 text-xs leading-relaxed text-[#52657A]">
        <p className="font-bold text-[#163A5F]">Migrasi Database SQL Referensi</p>
        <p className="mt-1">
          Skema multi-kategori PostgreSQL/Supabase tersedia di{' '}
          <code className="font-mono text-[#163A5F]">
            supabase/migrations/002_sig_jepara_multicategory.sql
          </code>{' '}
          sebagai kelanjutan aman dari skema awal{' '}
          <code className="font-mono text-[#163A5F]">001_initial_schema.sql</code>.
        </p>
      </div>
    </div>
  );
}
