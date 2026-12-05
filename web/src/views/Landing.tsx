import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import Logo from '../components/Logo';
import { api, type User } from '../lib/api';

type Props = {
  onAuth: (user: User) => void;
  onGetStarted: () => void;
};

export default function Landing({ onAuth, onGetStarted }: Props) {
  const [showAuth, setShowAuth] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ name, email, password, jobTitle: 'Operations' });
      onAuth(result.user);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in';
      const status = (err as Error & { status?: number }).status;
      setError(
        message === 'invalid_credentials'
          ? 'That email and password do not match an account.'
          : message === 'email_in_use'
            ? 'An account already exists for that email.'
            : message === 'weak_password'
              ? 'Use at least 8 characters.'
                              : message === 'database_not_configured' || status === 503
                ? 'The workspace database is not configured for this deployment yet.'
                : message || 'Sign in failed. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(178deg, #16232e 0%, #1d3a46 32%, #2a5158 62%, #3f6a63 100%)' }}
        />
        <div className="landing-hero-halo" />
        <div className="absolute -top-24 left-[-10%] w-[70vw] h-[46vw] max-w-[560px] max-h-[360px] rounded-full bg-[#7fc8b8] opacity-25 blur-[80px] drift" />
        <div className="absolute top-[40%] right-[-14%] w-[60vw] h-[40vw] max-w-[480px] max-h-[320px] rounded-full bg-[#8fb8d8] opacity-20 blur-[80px] floaty" />
        <svg className="contour-svg absolute inset-x-0 bottom-0 h-[70vh] w-full opacity-[0.16]" viewBox="0 0 900 600" preserveAspectRatio="xMidYMax slice">
          <g fill="none" stroke="white" strokeWidth="1">
            {Array.from({ length: 12 }).map((_, i) => (
              <path
                key={i}
                d={`M-40 ${190 + i * 34} C 140 ${150 + i * 34}, 280 ${230 + i * 34}, 460 ${186 + i * 34} C 620 ${146 + i * 34}, 760 ${214 + i * 34}, 940 ${172 + i * 34}`}
                style={{ animationDelay: `${i * 0.08}s` }}
              />
            ))}
          </g>
        </svg>
        <div className="absolute inset-0 grain opacity-40" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1120px] flex-col px-5 sm:px-10 py-6 sm:py-9">
        <header className="flex items-center justify-between gap-4">
          <Logo size={30} animate={false} className="text-white" />
          <p className="text-[11.5px] text-white/60 tracking-wide">Filabusi · Gwanda · Mutorashanga</p>
        </header>

        <main className="flex-1 grid items-center gap-12 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <section className="max-w-[600px]">
            <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#a9d8cb]">
              <span className="w-6 h-px bg-[#a9d8cb]/70" />
              Satellite intelligence for mining
            </p>
            <h1 className="mt-5 text-[clamp(2.6rem,6vw,4.35rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-white">
              See the risk before it becomes a disaster.
            </h1>
            <p className="mt-5 max-w-[480px] text-[16px] sm:text-[17px] leading-relaxed text-white/75">
              SIMORA reads Sentinel-1 and Sentinel-2 passes over your mine, compares every zone against its own
              rolling baseline, and turns the change into evidence you can act on.
            </p>

            <dl className="mt-9 grid max-w-[520px] grid-cols-3 gap-3">
              {[
                { k: '3', v: 'mines monitored' },
                { k: '26', v: 'live Sentinel-2 passes' },
                { k: 'rolling', v: 'baseline per zone' },
              ].map((item) => (
                <div key={item.v} className="rounded-2xl border border-white/12 bg-white/[0.055] px-3.5 py-3 backdrop-blur-sm">
                  <dt className="text-[21px] font-semibold text-white tabular tracking-tight">{item.k}</dt>
                  <dd className="text-[11px] text-white/60 mt-0.5 leading-snug">{item.v}</dd>
                </div>
              ))}
            </dl>

            <ul className="mt-8 space-y-2.5 text-[13px] text-white/65">
              {[
                'Anomalies are labelled as anomalies — never as confirmed hazards.',
                'Every finding shows its source, observation date and confidence.',
                'Ground movement, water, slope, dust and vegetation in one continuous view.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <span className="mt-[6px] w-1.5 h-1.5 rounded-full bg-[#9fd8c8] shrink-0" />
                  {line}
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={onGetStarted}
              className="mt-8 btn-sheen inline-flex items-center justify-center h-12 px-7 rounded-2xl bg-white text-[var(--ink)] text-[14px] font-semibold shadow-[0_10px_30px_rgba(5,18,26,0.25)]"
            >
              Get started
            </button>
          </section>

          <section className="w-full max-w-[420px] justify-self-center lg:justify-self-end">
            <div className="rounded-[28px] bg-[rgba(255,255,255,0.94)] backdrop-blur-xl border border-white/60 shadow-[0_30px_80px_rgba(5,18,26,0.35)] p-6 sm:p-7 slide-up">
              {!showAuth ? (
              <div className="space-y-4">
                <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Sign in</h2>
                <p className="text-[13px] text-[var(--muted)] leading-relaxed">
                  Access your workspace. New here? Use Get started on the left.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAuth(true)}
                  className="btn-sheen w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold"
                >
                  Sign in
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
                    {mode === 'login' ? 'Sign in' : 'Create your account'}
                  </h2>
                  <span className="text-[11px] text-[var(--muted)]">{mode === 'login' ? 'Workspace access' : 'New account'}</span>
                </div>

                <form className="mt-5 space-y-3" onSubmit={submit}>
                {mode === 'register' && (
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Full name</span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="T. Dube"
                      className="mt-1.5 w-full h-12 rounded-2xl border border-[var(--line)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="text-[12px] font-medium text-[var(--muted)]">Email</span>
                  <div className="relative mt-1.5">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-3.5 text-[15px] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="text-[12px] font-medium text-[var(--muted)]">Password</span>
                  <div className="relative mt-1.5">
                    <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-10 text-[15px] outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                {error && (
                  <p role="alert" className="text-[12.5px] leading-relaxed text-[var(--amber)] bg-[var(--amber-soft)] rounded-xl px-3 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-sheen w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold tracking-[-0.01em] disabled:opacity-60"
                >
                  {busy ? 'Verifying…' : mode === 'login' ? 'Enter SIMORA' : 'Create account and enter'}
                </button>
              </form>

              <p className="mt-4 text-[11.5px] leading-relaxed text-[var(--muted)]">
                Every account opens the same demonstration mines — Filabusi, Gwanda and the live Mutorashanga pass.
              </p>

              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError(null);
                }}
                className="mt-3 text-[12.5px] font-medium text-[var(--accent)]"
              >
                {mode === 'login' ? 'New to SIMORA? Create an account' : 'Already have access? Sign in'}
              </button>
              </>
            )}
            {showAuth && (
              <button type="button" onClick={() => setShowAuth(false)} className="mt-2 text-[12px] text-[var(--muted)]">
                Back
              </button>
            )}
            </div>
            <p className="mt-4 text-center text-[11px] text-white/45">
              Data sources: Copernicus Sentinel-1/2 · Open-Meteo · CAMS · Zimbabwe
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
