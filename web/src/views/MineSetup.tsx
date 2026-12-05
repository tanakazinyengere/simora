import { useState } from 'react';
import { FileText, MapPin } from 'lucide-react';
import { api } from '../lib/api';

type Props = {
  onComplete: () => void;
};

export default function MineSetup({ onComplete }: Props) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [documents, setDocuments] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this device.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        setLocating(false);
      },
      (err) => {
        setLocationError(err.message || 'Location permission denied.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !location.trim()) {
      setError('Mine name and location are required.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.mineSetup({
        name: name.trim(),
        location: location.trim(),
        latitude: latitude ? Number(latitude) : undefined,
        longitude: longitude ? Number(longitude) : undefined,
        documents: documents.trim() || undefined,
      });
      onComplete();
    } catch {
      setError('Could not submit your mine setup. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'linear-gradient(178deg, #16232e 0%, #1d3a46 32%, #2a5158 62%, #3f6a63 100%)' }} />
        <div className="absolute inset-0 grain opacity-40" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[640px] flex-col px-5 sm:px-10 py-6 sm:py-9">
        <header>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#a9d8cb]">Mine setup</p>
          <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.02em] text-white">Set up your mine</h1>
          <p className="mt-2 text-[14px] text-white/75">
            Choose your mine location and submit documents for review before any data is exposed. This prevents the theft of other mines' data.
          </p>
        </header>

        <main className="flex-1 py-8">
          <form onSubmit={submit} className="space-y-4 rounded-[24px] bg-white/95 p-6 shadow-[0_30px_80px_rgba(5,18,26,0.35)]">
            <label className="block">
              <span className="text-[12px] font-medium text-[var(--muted)]">Mine name</span>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Filabusi North" className="mt-1.5 w-full h-12 rounded-2xl border border-[var(--line)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-[var(--muted)]">Location</span>
              <div className="relative mt-1.5">
                <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                <input required value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Town, province" className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
              </div>
            </label>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-[var(--muted)]">Use device location (asks permission)</span>
              <button type="button" onClick={requestLocation} disabled={locating} className="h-9 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold disabled:opacity-60">
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            {locationError && <p className="text-[11.5px] text-[var(--amber)]">{locationError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12px] font-medium text-[var(--muted)]">Latitude (optional)</span>
                <input value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="-20.3" className="mt-1.5 w-full h-12 rounded-2xl border border-[var(--line)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-[var(--muted)]">Longitude (optional)</span>
                <input value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="30.1" className="mt-1.5 w-full h-12 rounded-2xl border border-[var(--line)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
              </label>
            </div>
            <label className="block">
              <span className="text-[12px] font-medium text-[var(--muted)]">Documents for review</span>
              <div className="relative mt-1.5">
                <FileText size={16} className="absolute left-3.5 top-3 text-[var(--faint)]" />
                <textarea value={documents} onChange={(e) => setDocuments(e.target.value)} rows={4} placeholder="List document references or upload notes for review" className="w-full rounded-2xl border border-[var(--line)] bg-white pl-10 pr-3.5 py-3 text-[15px] outline-none focus:border-[var(--accent)]" />
              </div>
            </label>
            {error && <p role="alert" className="text-[12.5px] leading-relaxed text-[var(--amber)] bg-[var(--amber-soft)] rounded-xl px-3 py-2.5">{error}</p>}
            <button type="submit" disabled={busy} className="btn-sheen w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold disabled:opacity-60">
              {busy ? 'Submitting…' : 'Submit for review'}
            </button>
            <button type="button" onClick={onComplete} className="w-full text-[12.5px] font-medium text-[var(--muted)]">
              Skip for now
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}
