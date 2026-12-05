import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, FileText, Plus } from 'lucide-react';
import { api, formatDate, type RecordItem } from '../lib/api';

const FILTERS = ['All', 'Investigation', 'Report', 'Document'] as const;

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  in_review: 'In review',
  closed: 'Closed',
  final: 'Final',
};

export default function Records({
  mineId,
  mineName,
  onBack,
  onChanged,
}: {
  mineId: string;
  mineName: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const result = await api.records();
      setRecords(result.records);
    } catch {
      setNotice('Records could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (kind: 'Investigation' | 'Report') => {
    setBusy(true);
    try {
      await api.createRecord({
        mineId,
        kind,
        title: `${kind} — ${mineName}`,
        summary: `Raised from ${mineName} overview context.`,
      });
      await load();
      onChanged();
      setNotice(`${kind} created and linked to ${mineName}.`);
    } catch {
      setNotice('Could not create the record. Sign in again and retry.');
    } finally {
      setBusy(false);
    }
  };

  const advance = async (record: RecordItem) => {
    const next = record.kind === 'Report' ? 'final' : record.status === 'open' ? 'in_review' : 'closed';
    setBusy(true);
    try {
      const result = await api.updateRecord(record.id, next);
      setRecords((rows) => rows.map((row) => (row.id === record.id ? { ...row, ...result.record } : row)));
      setNotice(`${record.title} → ${STATUS_LABEL[next] || next}`);
    } catch {
      setNotice('Status could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  const visible = filter === 'All' ? records : records.filter((record) => record.kind === filter);

  return (
    <main className="fade-in">
      <div className="pt-2 flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[15px] font-medium py-2 text-white">
          <ArrowLeft size={18} /> Back
        </button>
        <span className="text-[13px] text-white/75">{records.length} saved</span>
      </div>

      <h1 className="text-[clamp(2rem,8vw,3.2rem)] font-semibold tracking-[-0.035em] mt-4 text-white">Records</h1>
      <p className="text-[15px] text-white/80 mt-2 leading-relaxed max-w-[560px]">
        Investigations, reports and documents created from intelligence context. Each record keeps the mine and zone it
        came from.
      </p>

      {notice && (
        <p className="text-[13px] text-[var(--amber)] bg-[var(--amber-soft)] rounded-2xl px-4 py-3 mt-4">{notice}</p>
      )}

      <div className="mt-6 lg:grid lg:grid-cols-[1.3fr_0.7fr] lg:gap-8 lg:items-start">
        <div className="min-w-0">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {FILTERS.map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`h-9 px-3.5 rounded-full text-[12.5px] font-medium shrink-0 ${
                  filter === item ? 'bg-white text-[var(--ink)]' : 'bg-white/10 border border-white/20 text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-4 divide-y divide-[var(--line)] widget-glass rounded-[24px] px-4">
            {loading && <p className="text-[14px] text-[var(--muted)] py-6">Loading records…</p>}
            {!loading && visible.length === 0 && (
              <p className="text-[14px] text-[var(--muted)] py-6">No {filter === 'All' ? '' : filter.toLowerCase()} records yet.</p>
            )}
            {visible.map((record) => (
              <div key={record.id} className="py-3.5 flex items-start gap-3">
                <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] grid place-items-center shrink-0 text-[var(--accent)]">
                  <FileText size={15} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{record.title}</p>
                  <p className="text-[12px] text-[var(--faint)] mt-0.5">
                    {record.kind} • {record.mineName || mineName} • {formatDate(record.created_at)}
                    {record.pages ? ` • ${record.pages} pages` : ''}
                  </p>
                  <p className="text-[12px] text-[var(--muted)] mt-1 leading-snug">{record.summary}</p>
                </div>
                <button
                  onClick={() => advance(record)}
                  disabled={busy}
                  className="shrink-0 h-8 px-3 rounded-full border border-[var(--line)] text-[11.5px] font-medium flex items-center gap-1 disabled:opacity-50"
                >
                  {STATUS_LABEL[record.status] || record.status}
                  <ChevronRight size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 space-y-3 mt-6 lg:mt-0">
          <div className="widget-glass rounded-[24px] p-5">
            <p className="text-[13px] text-[var(--muted)]">Create from this mine</p>
            <p className="text-[15px] font-semibold mt-1">{mineName}</p>
            <div className="grid grid-cols-1 gap-3 mt-4">
              <button
                onClick={() => create('Investigation')}
                disabled={busy}
                className="h-12 rounded-full bg-[var(--ink)] text-white text-[14px] font-medium disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                <Plus size={15} /> New Investigation
              </button>
              <button
                onClick={() => create('Report')}
                disabled={busy}
                className="h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium disabled:opacity-60 flex items-center justify-center gap-1.5"
              >
                <Plus size={15} /> New Report
              </button>
            </div>
          </div>
          <p className="text-[12px] text-white/65 leading-relaxed">
            Records are scoped to your organisation. Creating one writes an audit entry against your account.
          </p>
        </div>
      </div>
    </main>
  );
}
