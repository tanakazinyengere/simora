import { useState } from 'react';
import { ArrowLeft, Calendar, Check, Eye, EyeOff, LockKeyhole, Mail, Satellite, ShieldCheck, Sparkles } from 'lucide-react';
import Logo from './Logo';
import { api, type User } from '../lib/api';

type Props = {
  onAuth: (user: User) => void;
  onBack: () => void;
  startStep?: number;
};

const PLANS = [
  { id: 'pro', name: 'Pro', monthly: 29, annual: 290, note: '3 minerals, 90-day history, priority support', featured: true, minerals: 3 },
  { id: 'enterprise', name: 'Enterprise', monthly: 99, annual: 990, note: '10 minerals, 1-year history, dedicated support', featured: false, minerals: 10 },
];

const STEP_ANIM = ['anim-rise', 'anim-slide-right', 'anim-scale', 'anim-flip'];

export default function Onboarding({ onAuth, onBack, startStep = 0 }: Props) {
  const [step, setStep] = useState(startStep);
  const [plan, setPlan] = useState('pro');
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const submitSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.register({ name, email, password, jobTitle: 'Operations' });
      setStep(3);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account';
      setError(message === 'email_in_use' ? 'An account already exists for that email.' : message === 'weak_password' ? 'Use at least 8 characters.' : 'Could not create the account. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitSignin = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.login(email, password);
      onAuth(result.user);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(message === 'invalid_credentials' ? 'That email and password do not match an account.' : message || 'Sign in failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const anim = STEP_ANIM[step] || 'anim-rise';

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'linear-gradient(178deg, #16232e 0%, #1d3a46 32%, #2a5158 62%, #3f6a63 100%)' }} />
        <div className="absolute inset-0 grain opacity-40" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[720px] flex-col px-5 sm:px-10 py-6 sm:py-9">
        <header className="flex items-center justify-between gap-4">
          <button onClick={onBack} className="flex items-center gap-2 text-white/70 text-[13px]">
            <ArrowLeft size={16} /> Back
          </button>
          <Logo size={26} animate={false} variant="white" className="text-white" />
        </header>

        <main className="flex-1 flex items-center justify-center py-10">
          <div key={step} className={`w-full max-w-[520px] rounded-[28px] bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_30px_80px_rgba(5,18,26,0.35)] p-6 sm:p-7 ${anim}`}>
            {step === 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#2a5158]">Welcome to SIMORA</p>
                <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">Mineral prediction for safety through satellite data and intelligence</h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[var(--muted)]">
                  SIMORA reads Sentinel-1 and Sentinel-2 passes over your mine, compares every zone against its own rolling baseline, and turns change into evidence you can act on. Ground movement, water, slope, dust and vegetation in one continuous view.
                </p>
                <ul className="mt-5 space-y-2.5 text-[13px] text-[var(--ink)]">
                  {[
                    'Anomalies are labelled as anomalies — never as confirmed hazards.',
                    'Every finding shows its source, observation date and confidence.',
                    'Your data stays scoped to your organisation.',
                  ].map((line, i) => (
                    <li key={line} className="flex items-start gap-2.5" style={{ animationDelay: `${i * 0.08}s` }}>
                      <Satellite size={15} className="mt-0.5 text-[var(--accent)] shrink-0" />
                      {line}
                    </li>
                  ))}
                </ul>
                <button onClick={() => setStep(1)} className="mt-6 w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold btn-sheen">
                  Continue
                </button>
              </div>
            )}

            {step === 1 && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#2a5158]">Choose your plan</p>
                <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">Pick the tier that fits your operation</h2>
                <p className="mt-2 text-[13px] text-[var(--muted)]">Payments are in demo mode — selecting a plan lets you through.</p>

                <div className="mt-4 flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-2)] p-1 w-fit">
                  <button
                    onClick={() => setBilling('monthly')}
                    className={`px-4 h-9 rounded-full text-[12.5px] font-semibold transition ${billing === 'monthly' ? 'bg-[var(--ink)] text-white' : 'text-[var(--muted)]'}`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBilling('annual')}
                    className={`px-4 h-9 rounded-full text-[12.5px] font-semibold transition ${billing === 'annual' ? 'bg-[var(--ink)] text-white' : 'text-[var(--muted)]'}`}
                  >
                    Annual <span className="ml-1 text-[10px] opacity-80">save 2 months</span>
                  </button>
                </div>

                <div className="mt-5 space-y-3">
                  {PLANS.map((p, i) => (
                    <div
                      key={p.id}
                      className={`rounded-2xl border p-4 transition hover:shadow-md ${p.featured ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--line)] bg-white'} ${plan === p.id ? 'ring-2 ring-[var(--accent)]' : ''}`}
                      style={{ animationDelay: `${i * 0.1}s` }}
                    >
                      <button
                        onClick={() => { setPlan(p.id); setStep(2); }}
                        className="w-full text-left"
                      >
                        <div className="flex items-baseline justify-between">
                          <span className="font-semibold flex items-center gap-2">
                            {p.featured && <Sparkles size={14} className="text-[var(--accent)]" />}
                            {p.name}
                          </span>
                          <span className="text-[18px] font-semibold tabular">
                            ${billing === 'monthly' ? p.monthly : p.annual}
                            <span className="text-[11px] font-normal text-[var(--muted)]">/{billing === 'monthly' ? 'mo' : 'yr'}</span>
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] text-[var(--muted)]">{p.note}</p>
                        {p.featured && <span className="mt-2 inline-block text-[10.5px] uppercase tracking-wide text-[var(--accent)]">Recommended</span>}
                      </button>
                      <div className="mt-3 pt-3 border-t border-[var(--line)]/60 flex items-center justify-between">
                        <span className="text-[11.5px] text-[var(--muted)]">Already have an account?</span>
                        <button
                          onClick={() => setStep(3)}
                          className="text-[12px] font-semibold text-[var(--accent)] hover:underline"
                        >
                          Login
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button onClick={() => setStep(0)} className="mt-3 text-[12.5px] font-medium text-[var(--accent)]">Back</button>
              </div>
            )}

            {step === 2 && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#2a5158]">Create your account</p>
                <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">Sign up to get your plan</h2>
                <form className="mt-5 space-y-3" onSubmit={submitSignup}>
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Full name</span>
                    <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="T. Dube" className="mt-1.5 w-full h-12 rounded-2xl border border-[var(--line)] bg-white px-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Email</span>
                    <div className="relative mt-1.5">
                      <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                      <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
                    </div>
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Password</span>
                    <div className="relative mt-1.5">
                      <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                      <input required type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-10 text-[15px] outline-none focus:border-[var(--accent)]" />
                      <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </label>
                  {error && <p role="alert" className="text-[12.5px] leading-relaxed text-[var(--amber)] bg-[var(--amber-soft)] rounded-xl px-3 py-2.5">{error}</p>}
                  <button type="submit" disabled={busy} className="btn-sheen w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold disabled:opacity-60">
                    {busy ? 'Creating…' : 'Create account'}
                  </button>
                </form>
                <button onClick={() => setStep(1)} className="mt-3 text-[12.5px] font-medium text-[var(--accent)]">Back to plans</button>
              </div>
            )}

            {step === 3 && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#2a5158]">Sign in</p>
                <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">Sign in to enter SIMORA</h2>
                <form className="mt-5 space-y-3" onSubmit={submitSignin}>
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Email</span>
                    <div className="relative mt-1.5">
                      <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                      <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-3.5 text-[15px] outline-none focus:border-[var(--accent)]" />
                    </div>
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-medium text-[var(--muted)]">Password</span>
                    <div className="relative mt-1.5">
                      <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
                      <input required type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="w-full h-12 rounded-2xl border border-[var(--line)] bg-white pl-10 pr-10 text-[15px] outline-none focus:border-[var(--accent)]" />
                      <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </label>
                  {error && <p role="alert" className="text-[12.5px] leading-relaxed text-[var(--amber)] bg-[var(--amber-soft)] rounded-xl px-3 py-2.5">{error}</p>}
                  <button type="submit" disabled={busy} className="btn-sheen w-full h-12 rounded-2xl bg-[var(--ink)] text-white text-[14px] font-semibold disabled:opacity-60">
                    {busy ? 'Verifying…' : 'Enter SIMORA'}
                  </button>
                </form>
                <div className="mt-4 flex items-center gap-2 text-[12px] text-[var(--muted)]">
                  <ShieldCheck size={14} className="text-[var(--accent)]" />
                  Selected plan: {PLANS.find((p) => p.id === plan)?.name}
                </div>
                <button onClick={() => setStep(1)} className="mt-3 text-[12.5px] font-medium text-[var(--accent)]">Back to plans</button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
