import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, Search, Sparkles } from 'lucide-react';
import { api, type MineListItem, type Snapshot, type User } from './lib/api';
import Splash from './components/Splash';
import AuthSuccess from './components/AuthSuccess';
import Landing from './views/Landing';
import Onboarding from './components/Onboarding';
import MineSetup from './views/MineSetup';
import Overview from './views/Overview';
import Detail from './views/Detail';
import MapView from './views/MapView';
import Records from './views/Records';
import Calendar from './views/Calendar';
import { AccountSheet, AskSheet, MineSwitcher, SearchSheet } from './components/Sheets';

type View =
  | { name: 'overview' }
  | { name: 'detail'; kind: string; zone?: string }
  | { name: 'map'; zone?: string }
  | { name: 'records' }
  | { name: 'calendar' };

type Sheets = { mine: boolean; search: boolean; account: boolean; ask: { open: boolean; context: string } };

const SPLASH_MS = 2300;

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [mines, setMines] = useState<MineListItem[]>([]);
  const [mineId, setMineId] = useState<string | null>(() => localStorage.getItem('simora.mine'));
  const [data, setData] = useState<{ mineId: string; snapshot: Snapshot } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ name: 'overview' });
  const [sheets, setSheets] = useState<Sheets>({ mine: false, search: false, account: false, ask: { open: false, context: '' } });
  const [toast, setToast] = useState<string | null>(null);
  const [authFlash, setAuthFlash] = useState(false);
  const overviewScroll = useRef(0);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  /* ---------- boot ---------- */
  useEffect(() => {
    let cancelled = false;
    const started = Date.now();
    const finish = () => {
      if (cancelled) return;
      const remaining = Math.max(0, SPLASH_MS - (Date.now() - started));
      window.setTimeout(() => !cancelled && setReady(true), remaining);
    };

    api
      .me()
      .then(async (result) => {
        if (cancelled) return;
        setUser(result.user);
        setNeedsSetup(!result.user.god && !localStorage.getItem(`simora.setupDone.${result.user.id}`));
        const list = await api.mines();
        if (cancelled) return;
        setMines(list.mines);
        if (list.mines.length && !list.mines.some((mine) => mine.id === mineId)) {
          setMineId(list.mines[0].id);
        }
        finish();
      })
      .catch(() => finish());

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- data ---------- */
  const loadSnapshot = useCallback(
    async (id: string) => {
      setLoadError(null);
      try {
        const snapshot = await api.snapshot(id);
        setData({ mineId: id, snapshot });
      } catch (error) {
        const status = (error as Error & { status?: number }).status;
        if (status === 401) {
          setUser(null);
          setData(null);
        } else {
          setLoadError('The intelligence service could not return this mine. Check that the API is running.');
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!user || !mineId) return;
    localStorage.setItem('simora.mine', mineId);
    if (!mines.some((mine) => mine.id === mineId)) return;
    if (data?.mineId !== mineId) void loadSnapshot(mineId);
  }, [user, mineId, mines, data?.mineId, loadSnapshot]);

  const onAuth = async (nextUser: User) => {
    setNeedsSetup(!nextUser.god && !localStorage.getItem(`simora.setupDone.${nextUser.id}`));
    setAuthFlash(true);
    const started = Date.now();
    setUser(nextUser);
    try {
      const list = await api.mines();
      setMines(list.mines);
      if (list.mines.length) setMineId(list.mines[0].id);
    } catch {
      /* the overview shows its own empty state */
    }
    setView({ name: 'overview' });
    const remaining = Math.max(0, 1350 - (Date.now() - started));
    window.setTimeout(() => setAuthFlash(false), remaining);
  };

  const signOut = async () => {
    try {
      await api.logout();
    } catch {
      /* the local session is dropped regardless */
    }
    setUser(null);
    setOnboarding(false);
    setNeedsSetup(false);
    setData(null);
    setMines([]);
    setSheets({ mine: false, search: false, account: false, ask: { open: false, context: '' } });
    setView({ name: 'overview' });
  };

  const switchMine = (id: string) => {
    if (id === mineId) {
      setSheets((s) => ({ ...s, mine: false }));
      return;
    }
    setMineId(id);
    setData(null);
    setView({ name: 'overview' });
    setSheets((s) => ({ ...s, mine: false }));
    window.scrollTo({ top: 0 });
  };

  const stepMine = (dir: number) => {
    if (!mines.length || !mineId) return;
    const index = mines.findIndex((mine) => mine.id === mineId);
    const next = mines[(index + dir + mines.length) % mines.length];
    switchMine(next.id);
  };

  const openDetail = (kind: string, zone?: string) => {
    if (view.name === 'overview') overviewScroll.current = window.scrollY;
    setSheets((s) => ({ ...s, ask: { ...s.ask, open: false } }));
    setView({ name: 'detail', kind, zone });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const backToOverview = () => {
    setView({ name: 'overview' });
    requestAnimationFrame(() => window.scrollTo({ top: overviewScroll.current }));
  };

  const createRecord = async (kind: 'Investigation' | 'Report', title: string, zoneCode?: string) => {
    if (!mineId) return;
    try {
      await api.createRecord({ mineId, kind, title, zoneCode });
      await loadSnapshot(mineId);
      notify(`${kind} saved to ${data?.snapshot.mine.name ?? 'this mine'}.`);
    } catch {
      notify('The record could not be saved. Sign in again and retry.');
    }
  };

  const snapshot = data && data.mineId === mineId ? data.snapshot : null;
  const mineIndex = Math.max(0, mines.findIndex((mine) => mine.id === mineId));

  if (!ready) return <Splash />;
  if (!user && onboarding) return <Onboarding onAuth={onAuth} onBack={() => setOnboarding(false)} />;
  if (!user) return <Landing onAuth={onAuth} onGetStarted={() => setOnboarding(true)} />;
  if (needsSetup) return <MineSetup onComplete={() => { if (user) localStorage.setItem(`simora.setupDone.${user.id}`, '1'); setNeedsSetup(false); }} />;

  /* Handover animation sits above the workspace for one beat after auth. */
  const authOverlay = authFlash ? <AuthSuccess /> : null;

  return (
    <div className="min-h-screen overflow-x-clip relative">
      <div aria-hidden="true" className="fixed inset-0 -z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(rgb(26,47,62) 0%, rgb(39,69,86) 34%, rgb(58,90,94) 62%, rgb(90,110,104) 100%)' }}
        />
        <div className="absolute -top-24 left-[-10%] w-[70vw] h-[46vw] max-w-[520px] max-h-[340px] rounded-full bg-[#7fc8b8] opacity-30 blur-[70px] floaty" />
        <div className="absolute top-[18%] right-[-12%] w-[60vw] h-[40vw] max-w-[460px] max-h-[300px] rounded-full bg-[#8fb8d8] opacity-25 blur-[70px] floaty" />
        <div className="absolute top-[46%] left-[8%] w-[44vw] h-[30vw] max-w-[360px] max-h-[220px] rounded-full bg-[#e8c99a] opacity-15 blur-[60px]" />
        <svg className="absolute inset-0 w-full h-full opacity-[0.10]" viewBox="0 0 800 1200" preserveAspectRatio="none">
          <g fill="none" stroke="white" strokeWidth="1">
            {[200, 360, 520, 700, 880, 1050].map((y, index) => (
              <path
                key={y}
                d={`M-20 ${y} C180 ${y - 40 + index * 4} 320 ${y + 40} 520 ${y - 10} C660 ${y - 45} 740 ${y + 10} 820 ${y - 20}`}
              />
            ))}
          </g>
        </svg>
        <div className="absolute inset-0 grain opacity-40" />
      </div>

      <div className="relative z-10 mx-auto max-w-[820px] lg:max-w-[1180px] px-5 sm:px-8 pt-4 pb-[max(7.5rem,env(safe-area-inset-bottom))] lg:pb-16">
        {view.name === 'overview' && (
          <header className="w-full max-w-full overflow-hidden">
            <div className="flex items-center justify-between gap-2 min-w-0" style={{ minHeight: 68 }}>
              <button onClick={() => setSheets((s) => ({ ...s, mine: true }))} className="text-left min-w-0 flex-1 block" aria-label="Choose mine">
                <span className="block text-[19px] font-semibold text-white leading-tight truncate">
                  {snapshot?.mine.name ?? mines[mineIndex]?.name ?? 'SIMORA'}
                </span>
                <span className="block text-[12px] text-white/70 truncate">
                  {snapshot ? `${snapshot.mine.province} • ${snapshot.mine.type}` : 'Loading mine context…'}
                </span>
              </button>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    overviewScroll.current = window.scrollY;
                    setView({ name: 'calendar' });
                    window.scrollTo({ top: 0 });
                  }}
                  className="w-10 h-10 rounded-full text-white grid place-items-center"
                  aria-label="Calendar"
                >
                  <CalendarDays size={18} />
                </button>
                <button
                  onClick={() => setSheets((s) => ({ ...s, search: true }))}
                  className="w-10 h-10 rounded-full text-white grid place-items-center"
                  aria-label="Search"
                >
                  <Search size={18} />
                </button>
                <button
                  onClick={() => setSheets((s) => ({ ...s, ask: { open: true, context: snapshot ? `${snapshot.mine.name} overview` : '' } }))}
                  className="h-10 px-3.5 rounded-full bg-white text-[var(--ink)] flex items-center gap-1.5 text-[13px] font-semibold"
                  aria-label="Ask SIMORA"
                >
                  <Sparkles size={14} /> Ask
                </button>
                <button
                  onClick={() => setSheets((s) => ({ ...s, account: true }))}
                  className="w-10 h-10 rounded-full bg-[#dce8e6] text-[var(--accent)] grid place-items-center text-[13px] font-bold shrink-0"
                  aria-label="Profile"
                >
                  {user.initials}
                </button>
              </div>
            </div>
          </header>
        )}

        {loadError && (
          <div className="mt-6 widget-glass rounded-[22px] p-4">
            <p className="text-[13.5px]">{loadError}</p>
            <button
              onClick={() => mineId && loadSnapshot(mineId)}
              className="mt-3 h-9 px-4 rounded-full bg-[var(--ink)] text-white text-[12.5px]"
            >
              Retry
            </button>
          </div>
        )}

        {!snapshot && !loadError && (
          <div className="mt-6 space-y-4" aria-busy="true">
            <div className="h-3 w-32 rounded-full skeleton" />
            <div className="h-14 w-3/4 rounded-2xl skeleton" />
            <div className="h-4 w-1/2 rounded-full skeleton" />
            <div className="h-56 rounded-[26px] skeleton" />
            <p className="text-[12px] text-white/60">Reading the latest pass and rebuilding the baseline…</p>
          </div>
        )}

        {snapshot && view.name === 'overview' && (
          <Overview
            snapshot={snapshot}
            mines={mines}
            mineIndex={mineIndex}
            onOpenDetail={openDetail}
            onOpenMap={(zone) => {
              overviewScroll.current = window.scrollY;
              setView({ name: 'map', zone });
              window.scrollTo({ top: 0 });
            }}
            onOpenRecords={() => {
              overviewScroll.current = window.scrollY;
              setView({ name: 'records' });
              window.scrollTo({ top: 0 });
            }}
            onOpenAsk={(context) => setSheets((s) => ({ ...s, ask: { open: true, context: context || `${snapshot.mine.name} overview` } }))}
            onOpenSearch={() => setSheets((s) => ({ ...s, search: true }))}
            onOpenAccount={() => setSheets((s) => ({ ...s, account: true }))}
            onOpenMineSwitcher={() => setSheets((s) => ({ ...s, mine: true }))}
            onSwipeMine={stepMine}
          />
        )}

        {snapshot && view.name === 'detail' && (
          <Detail
            mineId={snapshot.mine.id}
            kind={view.kind}
            zone={view.zone}
            snapshot={snapshot}
            onBack={backToOverview}
            onOpenDetail={openDetail}
            onOpenMap={(zone) => setView({ name: 'map', zone })}
            onOpenAsk={(context) => setSheets((s) => ({ ...s, ask: { open: true, context } }))}
            onCreateRecord={createRecord}
            onOpenRecords={() => setView({ name: 'records' })}
          />
        )}

        {snapshot && view.name === 'map' && (
          <MapView
            snapshot={snapshot}
            initialZone={view.zone}
            onBack={backToOverview}
            onOpenDetail={openDetail}
            onOpenAsk={(context) => setSheets((s) => ({ ...s, ask: { open: true, context } }))}
          />
        )}

        {snapshot && view.name === 'records' && (
          <Records
            mineId={snapshot.mine.id}
            mineName={snapshot.mine.name}
            onBack={backToOverview}
            onChanged={() => void loadSnapshot(snapshot.mine.id)}
          />
        )}

        {snapshot && view.name === 'calendar' && (
          <Calendar
            snapshot={snapshot}
            onBack={backToOverview}
            onOpenDetail={openDetail}
          />
        )}
      </div>

      {snapshot && view.name !== 'overview' && (
        <button
          onClick={() =>
            setSheets((s) => ({
              ...s,
              ask: {
                open: true,
                context:
                  view.name === 'detail'
                    ? `${snapshot.mine.name} • ${snapshot.primary.zoneLabel} • ${view.kind} detail`
                    : `${snapshot.mine.name} • ${view.name}`,
              },
            }))
          }
          className="fixed right-5 lg:right-8 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] lg:bottom-8 z-50 w-[56px] h-[56px] rounded-full bg-white text-[var(--ink)] grid place-items-center shadow-soft border border-white/40"
          aria-label="Ask SIMORA"
        >
          <Sparkles size={22} />
        </button>
      )}

      {authOverlay}

      {sheets.mine && (
        <MineSwitcher mines={mines} currentId={mineId || ''} onSelect={switchMine} onClose={() => setSheets((s) => ({ ...s, mine: false }))} />
      )}
      {sheets.search && (
        <SearchSheet
          onClose={() => setSheets((s) => ({ ...s, search: false }))}
          onNavigate={(result) => {
            switchMine(result.mineId);
            if (result.view === 'detail') setView({ name: 'detail', kind: result.detail || 'ground', zone: result.zone });
            else if (result.view === 'records') setView({ name: 'records' });
            else setView({ name: 'overview' });
          }}
        />
      )}
      {sheets.account && <AccountSheet user={user} onClose={() => setSheets((s) => ({ ...s, account: false }))} onSignOut={signOut} />}
      {sheets.ask.open && snapshot && (
        <AskSheet snapshot={snapshot} context={sheets.ask.context} onClose={() => setSheets((s) => ({ ...s, ask: { ...s.ask, open: false } }))} />
      )}

      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[max(6.5rem,env(safe-area-inset-bottom))] lg:bottom-6 z-[80] bg-[var(--ink)] text-white text-[13px] px-4 py-3 rounded-full shadow-lg max-w-[calc(100vw-2rem)] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
