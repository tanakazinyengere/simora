import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, LogOut, Search, Sparkles, X } from 'lucide-react';
import {
  api,
  type AssistantReply,
  type MineListItem,
  type Snapshot,
  type User,
} from '../lib/api';

export function Sheet({ onClose, children, dark = false }: { onClose: () => void; children: React.ReactNode; dark?: boolean }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto pt-[max(1rem,var(--safe-area-inset-top))] bg-black/30 backdrop-blur-[2px] fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="min-h-full flex items-end justify-center">
        <div
          className={`w-full max-w-[820px] slide-up ${dark ? 'bg-[var(--surface-2)]' : ''} rounded-t-[28px] overflow-hidden`}
          onClick={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function MineSwitcher({
  mines,
  currentId,
  onSelect,
  onClose,
}: {
  mines: MineListItem[];
  currentId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet onClose={onClose}>
      <div className="bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-5" />
        <div className="flex justify-between items-center">
          <h2 className="text-[20px] font-semibold">Choose a mine</h2>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-[var(--surface-2)] grid place-items-center">
            <X size={17} />
          </button>
        </div>
        <div className="mt-4 divide-y divide-[var(--line)]">
          {mines.map((mine) => (
            <button key={mine.id} onClick={() => onSelect(mine.id)} className="w-full flex items-center justify-between py-4 text-left gap-3">
              <span className="min-w-0">
                <span className="block font-medium">{mine.name}</span>
                <span className="block text-[13px] text-[var(--muted)] mt-0.5">{mine.location}</span>
                <span className="block text-[12px] text-[var(--accent)] mt-1">
                  {mine.summary
                    ? `${mine.summary.needsReview > 0 ? `${mine.summary.needsReview} need review` : 'No items need review'} • ${mine.summary.zones} zones reporting`
                    : 'Awaiting first pass'}
                </span>
              </span>
              {currentId === mine.id && (
                <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-white grid place-items-center shrink-0">
                  <Check size={14} />
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="mt-4 text-[12px] text-[var(--muted)]">
          Switching updates every observation, chart and record on the next screen together.
        </p>
      </div>
    </Sheet>
  );
}

export function AccountSheet({ user, onClose, onSignOut }: { user: User; onClose: () => void; onSignOut: () => void }) {
  const [view, setView] = useState<'main' | 'settings' | 'navigate'>('main');
  const [prefs, setPrefs] = useState({ alertsEnabled: true, weeklySummary: true });
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .account()
      .then((result) => {
        setPrefs(result.preferences);
      })
      .catch(() => setError('Account details could not be loaded.'));
  }, []);

  const toggle = async (key: 'alertsEnabled' | 'weeklySummary') => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await api.preferences(next);
    } catch {
      setPrefs(prefs);
      setError('Preference could not be saved.');
    }
  };

  return (
    <Sheet onClose={onClose}>
      <div className="bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-5" />
        <div className="flex justify-between">
          <div className="flex gap-3">
            <span className="w-12 h-12 rounded-full bg-[#dce8e6] grid place-items-center font-semibold text-[var(--accent)]">{user.initials}</span>
            <span>
              <span className="block font-semibold">{user.name}</span>
              <span className="block text-[13px] text-[var(--muted)]">{user.jobTitle}</span>
            </span>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-[var(--surface-2)] grid place-items-center">
            <X size={17} />
          </button>
        </div>
        <p className="text-[13px] text-[var(--muted)] mt-4">
          Organisation • {user.organisation.name} · {user.organisation.plan}
        </p>

        {view === 'main' && (
          <div className="mt-5 space-y-3">
            <button
              onClick={() => setView('settings')}
              className="w-full h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium flex items-center justify-center gap-2"
            >
              Settings
            </button>
            <button
              onClick={() => setView('navigate')}
              className="w-full h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium flex items-center justify-center gap-2"
            >
              How to navigate
            </button>
          </div>
        )}

        {view === 'settings' && (
          <div className="mt-4">
            <button onClick={() => setView('main')} className="text-[13px] text-[var(--accent)] font-medium mb-3">
              ← Back
            </button>
            <Toggle label="Alert notifications" on={prefs.alertsEnabled} onChange={() => toggle('alertsEnabled')} />
            <Toggle label="Weekly summary" on={prefs.weeklySummary} onChange={() => toggle('weeklySummary')} />
          </div>
        )}

        {view === 'navigate' && (
          <div className="mt-4">
            <button onClick={() => setView('main')} className="text-[13px] text-[var(--accent)] font-medium mb-3">
              ← Back
            </button>
            <p className="text-[11px] uppercase tracking-wide text-[var(--faint)]">How to navigate</p>
            <ul className="mt-2 space-y-2 text-[13px] text-[var(--ink)]">
              {[
                'Overview — headline, widgets, zones, recent observations.',
                'Tap a widget or zone to open its detail evidence.',
                'Map — spatial view, layers, zones and pins.',
                'Search (dock) — mines, zones, observations, records.',
                'Ask SIMORA — questions about the current mine.',
                'Swipe the dock to change mines; tap to search.',
                'Records — saved investigations, reports, documents.',
                'Account — preferences and sign out.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && <p className="mt-3 text-[12px] text-[var(--amber)]">{error}</p>}

        {!confirming ? (
          <button onClick={() => setConfirming(true)} className="w-full mt-5 h-12 rounded-full border border-[var(--line)] font-medium flex items-center justify-center gap-2">
            <LogOut size={16} /> Sign out
          </button>
        ) : (
          <div className="mt-5 bg-[var(--surface-2)] rounded-2xl p-4">
            <p className="text-[14px] font-medium">Sign out of this device?</p>
            <div className="flex gap-2 mt-3">
              <button onClick={onSignOut} className="flex-1 h-11 rounded-full bg-[var(--ink)] text-white text-[14px]">
                Sign out
              </button>
              <button onClick={() => setConfirming(false)} className="flex-1 h-11 rounded-full bg-white border border-[var(--line)] text-[14px]">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-[var(--line)]">
      <span className="text-[15px]">{label}</span>
      <button
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={onChange}
        className={`w-12 h-7 rounded-full p-1 transition-colors ${on ? 'bg-[var(--accent)]' : 'bg-[#d5dce0]'}`}
      >
        <span className={`block w-5 h-5 bg-white rounded-full transition-transform ${on ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

export function SearchSheet({
  onClose,
  onNavigate,
}: {
  onClose: () => void;
  onNavigate: (result: { mineId: string; view: string; zone?: string; detail?: string }) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ type: string; label: string; meta: string; mineId: string; zone?: string; view: string; detail?: string }[]>([]);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    timer.current = window.setTimeout(async () => {
      try {
        const response = await api.search(query.trim());
        setResults(response.results);
      } catch {
        setResults([]);
      }
    }, 180);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [query]);

  return (
    <Sheet onClose={onClose}>
      <div className="bg-white p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-4" />
        <div className="flex items-center gap-2 bg-[var(--surface-2)] rounded-full px-4 h-12">
          <Search size={18} className="text-[var(--muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search mines, zones, observations, records"
            className="flex-1 bg-transparent outline-none text-[15px] min-w-0"
          />
          <button onClick={onClose} aria-label="Close search">
            <X size={18} />
          </button>
        </div>
        <div className="mt-3 max-h-[52vh] overflow-y-auto">
          {query && results.length === 0 && <p className="text-[14px] text-[var(--muted)] py-5">No matches in your organisation.</p>}
          {results.map((result, index) => (
            <button
              key={`${result.label}-${index}`}
              onClick={() => {
                onNavigate(result);
                onClose();
              }}
              className="w-full flex items-center justify-between py-3.5 border-b border-[var(--line)] text-left gap-3"
            >
              <span className="min-w-0">
                <span className="block text-[14px] font-medium [overflow-wrap:anywhere]">{result.label}</span>
                <span className="block text-[12px] text-[var(--faint)]">{result.meta}</span>
              </span>
              <span className="text-[12px] text-[var(--accent)] shrink-0">{result.type}</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

const SUGGESTIONS = ['What needs review?', 'How is the ground moving?', 'How much rain fell?', 'Is the slope stable?'];

export function AskSheet({
  snapshot,
  context,
  onClose,
}: {
  snapshot: Snapshot;
  context: string;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; reply?: AssistantReply; text?: string }[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setMessages((current) => [...current, { role: 'user', text: question }]);
    setInput('');
    setBusy(true);
    try {
      const response = await api.ask({ mineId: snapshot.mine.id, message: question, context });
      setMessages((current) => [...current, { role: 'assistant', reply: response.reply }]);
    } catch {
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: 'The assistant could not read the intelligence service. Nothing was invented; try again.' },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose}>
      <div className="bg-[var(--surface-2)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="w-10 h-1 rounded-full bg-[#dde3e7] mx-auto mb-4" />
        <div className="flex justify-between items-center">
          <h2 className="text-[20px] font-semibold flex items-center gap-2">
            <Sparkles size={18} className="text-[var(--accent)]" /> Ask SIMORA
          </h2>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-white grid place-items-center">
            <X size={17} />
          </button>
        </div>
        <p className="text-[12px] mt-2 bg-[var(--accent-soft)] text-[var(--accent)] inline-block px-3 py-1.5 rounded-full font-medium max-w-full truncate">
          Context: {context || `${snapshot.mine.name} overview`}
        </p>

        <div className="mt-4 space-y-3 max-h-[42vh] overflow-y-auto pr-1">
          {messages.length === 0 && (
            <p className="text-[14px] text-[var(--muted)] leading-relaxed">
              Ask about the current observation. Answers separate measured facts, derived interpretation and uncertainty.
            </p>
          )}
          {messages.map((message, index) =>
            message.role === 'user' ? (
              <div key={index} className="ml-auto max-w-[86%] rounded-[20px] px-4 py-3 text-[14px] leading-relaxed bg-[var(--ink)] text-white">
                {message.text}
              </div>
            ) : message.reply ? (
              <div key={index} className="max-w-[92%] rounded-[20px] px-4 py-3 bg-white border border-[var(--line)]">
                <p className="text-[13.5px] leading-relaxed">{message.reply.text}</p>
                <p className="text-[13px] leading-relaxed mt-2.5 text-[var(--muted)]">{message.reply.reading}</p>
                <p className="text-[12px] leading-relaxed mt-2.5 pt-2.5 border-t border-[var(--line)] text-[var(--muted)]">
                  <span className="font-semibold text-[var(--ink)]">Limits. </span>
                  {message.reply.limits}
                </p>
                <p className="text-[10.5px] text-[var(--faint)] mt-2">
                  {message.reply.source === 'caimex'
                    ? `Answered by CAIMEX${message.reply.model ? ` (${message.reply.model})` : ''} from this mine's grounded evidence.`
                    : 'Grounded answer from this mine\'s stored observations (CAIMEX not configured).'}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {message.reply.evidence.slice(0, 4).map((item) => (
                    <span key={item.label} className="text-[10.5px] bg-[var(--surface-2)] border border-[var(--line)] rounded-full px-2 py-1">
                      {item.label}: {item.value}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {message.reply.followUps.map((followUp) => (
                    <button key={followUp} onClick={() => ask(followUp)} className="text-[11.5px] text-[var(--accent)] bg-[var(--accent-soft)] rounded-full px-2.5 py-1.5">
                      {followUp}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div key={index} className="max-w-[86%] rounded-[20px] px-4 py-3 text-[13.5px] leading-relaxed bg-white border border-[var(--line)]">
                {message.text}
              </div>
            ),
          )}
          {busy && <p className="text-[13px] text-[var(--muted)]">Reading the latest pass…</p>}
        </div>

        {messages.length === 0 && (
          <div className="flex gap-2 mt-4 flex-wrap">
            {SUGGESTIONS.map((suggestion) => (
              <button key={suggestion} onClick={() => ask(suggestion)} className="text-[12px] bg-white border border-[var(--line)] rounded-full px-3 py-2">
                {suggestion}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask(input);
          }}
          className="flex gap-2 mt-3"
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about this observation…"
            className="flex-1 h-12 bg-white border border-[var(--line)] rounded-full px-4 text-[15px] min-w-0 outline-none"
          />
          <button type="submit" disabled={busy || !input.trim()} className="h-12 px-5 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium disabled:opacity-50">
            Send
          </button>
        </form>
        <p className="text-[11px] text-[var(--muted)] mt-2 flex items-center gap-1">
          Answers use only this mine's stored observations <ChevronRight size={11} />
        </p>
      </div>
    </Sheet>
  );
}
