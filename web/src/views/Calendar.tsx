import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Snapshot } from '../lib/api';
import { api, formatDate } from '../lib/api';

type Props = {
  snapshot: Snapshot;
  onBack: () => void;
};

type EventItem = { date: string; label: string; kind: string; zone?: string };

export default function Calendar({ snapshot, onBack }: Props) {
  const localDate = (iso: string) => {
    const date = new Date(iso);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const [records, setRecords] = useState<{ id: string; title: string; created_at: string; kind: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(() => {
    const d = new Date(snapshot.status.asOf);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    api
      .records()
      .then((result) => setRecords(result.records.map((r) => ({ id: r.id, title: r.title, created_at: r.created_at, kind: r.kind }))))
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, []);

  const events = useMemo<EventItem[]>(() => {
    const out: EventItem[] = [];
    snapshot.alerts.forEach((alert) => {
      out.push({ date: localDate(alert.createdAt), label: alert.title, kind: alert.severity === 'review' ? 'review' : 'watch', zone: alert.zoneId ? alert.zoneId.split('_').pop() || undefined : undefined });
    });
    records.forEach((record) => {
      out.push({ date: localDate(record.created_at), label: record.title, kind: 'record' });
    });
    out.push({ date: localDate(snapshot.coverage.lastPass), label: 'Satellite pass', kind: 'pass' });
    out.push({ date: localDate(snapshot.coverage.nextPass), label: 'Next pass', kind: 'pass' });
    return out;
  }, [snapshot, records]);

  const byDay = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    events.forEach((event) => {
      if (!map.has(event.date)) map.set(event.date, []);
      map.get(event.date)!.push(event);
    });
    return map;
  }, [events]);

  const days = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startWeekday = first.getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor]);

  const keyFor = (day: number) => {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const selectedEvents = selectedDay ? byDay.get(selectedDay) || [] : [];

  return (
    <main className="fade-in">
      <div className="pt-2 flex items-center justify-between gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[15px] font-medium py-2 text-white">
          <ArrowLeft size={18} /> Back
        </button>
        <span className="text-[12px] text-white/70">{snapshot.mine.name}</span>
      </div>

      <h1 className="text-[clamp(2rem,8vw,3.2rem)] font-semibold tracking-[-0.035em] mt-4 text-white">Calendar</h1>
      <p className="text-[15px] text-white/80 mt-2 leading-relaxed max-w-[560px]">
        Satellite passes, observations needing review, and records across the selected month.
      </p>

      <div className="mt-6 widget-glass rounded-[24px] p-4">
        <div className="flex items-center justify-between">
          <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className="w-9 h-9 rounded-full bg-white/10 grid place-items-center text-white" aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <p className="text-[15px] font-semibold text-white">
            {cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </p>
          <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className="w-9 h-9 rounded-full bg-white/10 grid place-items-center text-white" aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] text-white/60">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {days.map((day, index) => {
            if (day === null) return <div key={index} className="h-12" />;
            const key = keyFor(day);
            const dayEvents = byDay.get(key) || [];
            const isSelected = selectedDay === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedDay(isSelected ? null : key)}
                className={`h-12 rounded-xl text-[12px] flex flex-col items-center justify-center gap-1 ${isSelected ? 'bg-white text-[var(--ink)]' : 'bg-white/5 text-white'}`}
              >
                <span className="font-medium">{day}</span>
                {dayEvents.length > 0 && (
                  <span className="flex gap-0.5">
                    {dayEvents.slice(0, 3).map((event, i) => (
                      <span
                        key={i}
                        className={`w-1.5 h-1.5 rounded-full ${event.kind === 'review' ? 'bg-[var(--amber)]' : event.kind === 'record' ? 'bg-[#2b6cb0]' : 'bg-[var(--accent)]'}`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 widget-glass rounded-[24px] p-4">
        <p className="text-[13px] font-semibold text-white">
          {selectedDay ? formatDate(selectedDay + 'T00:00:00') : 'Select a day'}
        </p>
        {loading && <p className="text-[13px] text-[var(--muted)] mt-2">Loading records…</p>}
        {!loading && selectedEvents.length === 0 && (
          <p className="text-[13px] text-[var(--muted)] mt-2">No events on this day.</p>
        )}
        <div className="mt-2 divide-y divide-[var(--line)]">
          {selectedEvents.map((event, index) => (
            <div key={index} className="py-2.5 flex items-center gap-3">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${event.kind === 'review' ? 'bg-[var(--amber)]' : event.kind === 'record' ? 'bg-[#2b6cb0]' : 'bg-[var(--accent)]'}`}
              />
              <span className="text-[13px] text-white [overflow-wrap:anywhere]">{event.label}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
