import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, Sparkles } from 'lucide-react';
import { api, formatDate, formatTime, type Detail as DetailType, type Snapshot } from '../lib/api';
import { RainfallBars, Ring, TrendChart, DualChart } from '../components/Charts';
import OsmMap from '../components/OsmMap';

const COLORS: Record<string, string> = {
  ground: '#0f766e',
  rainfall: '#2b6cb0',
  environmental: '#0f766e',
  water: '#2b6cb0',
  slope: '#a8540a',
  air: '#a8540a',
  coverage: '#0f766e',
};

const TITLES: Record<string, string> = {
  ground: 'Ground movement',
  rainfall: 'Rainfall',
  environmental: 'Vegetation change',
  water: 'Surface water',
  slope: 'Slope stability',
  air: 'Dust and air quality',
  coverage: 'Monitoring coverage',
};

type Props = {
  mineId: string;
  kind: string;
  zone?: string;
  snapshot: Snapshot;
  onBack: () => void;
  onOpenDetail: (kind: string, zone?: string) => void;
  onOpenMap: (zone?: string) => void;
  onOpenAsk: (context: string) => void;
  onCreateRecord: (kind: 'Investigation' | 'Report', title: string, zoneCode?: string) => Promise<void>;
  onOpenRecords: () => void;
};

export default function Detail({
  mineId,
  kind,
  zone,
  snapshot,
  onBack,
  onOpenDetail,
  onOpenMap,
  onOpenAsk,
  onCreateRecord,
  onOpenRecords,
}: Props) {
  const [detail, setDetail] = useState<DetailType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setError(null);
    api
      .detail(mineId, kind, zone)
      .then((result) => {
        if (!cancelled) setDetail(result);
      })
      .catch(() => {
        if (!cancelled) setError('This evidence could not be loaded. Reload the observation.');
      });
    return () => {
      cancelled = true;
    };
  }, [mineId, kind, zone]);

  const create = async (recordKind: 'Investigation' | 'Report', title: string) => {
    setBusy(true);
    try {
      await onCreateRecord(recordKind, title, detail?.zone.code || zone);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="fade-in">
      <div className="pt-2 flex items-center justify-between gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-[15px] font-medium py-2 text-white">
          <ArrowLeft size={18} /> Back
        </button>
        <span className="text-[12px] text-white/70 bg-white/12 border border-white/15 rounded-full px-3 py-1.5 backdrop-blur">
          {snapshot.mine.name} • {snapshot.mine.commodity}
        </span>
      </div>

      {!detail && !error && (
        <div className="mt-8 space-y-4" aria-busy="true">
          <div className="h-6 w-40 rounded-full bg-white/15 animate-pulse" />
          <div className="h-16 w-3/4 rounded-3xl bg-white/15 animate-pulse" />
          <div className="h-64 rounded-[26px] bg-white/15 animate-pulse" />
          <p className="text-[12px] text-white/60">Loading the observation and its evidence…</p>
        </div>
      )}

      {error && (
        <div className="mt-8 widget-glass rounded-[24px] p-5">
          <p className="text-[14px] font-medium">{error}</p>
          <button onClick={onBack} className="mt-3 h-10 px-4 rounded-full bg-[var(--ink)] text-white text-[13px]">
            Return to overview
          </button>
        </div>
      )}

      {detail && (
        <>
          <div className="mt-5">
            <p className="text-[12.5px] font-medium tracking-wide text-white/70 uppercase">
              {detail.meta.category} • {detail.zone.label}
            </p>
            <h1 className="text-[clamp(2rem,7vw,3.4rem)] leading-[1.03] font-semibold tracking-[-0.04em] mt-2 text-white">
              {TITLES[detail.kind] || detail.meta.label}
            </h1>
            <p className="text-[14px] text-white/70 mt-2">
              {detail.zone.label} — {detail.zone.name} • {formatDate(detail.provenance.observedAt)} {formatTime(detail.provenance.observedAt)} UTC
            </p>
          </div>

          <div className="mt-6 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:gap-8 lg:items-start">
            <div className="min-w-0 space-y-4">
              <div className="widget-glass rounded-[26px] p-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[13px] text-[var(--muted)]">{detail.meta.label}</p>
                    <p className="text-[clamp(2.8rem,12vw,4rem)] leading-none font-semibold tracking-[-0.045em] mt-1 tabular">
                      {detail.headline.value.toFixed(detail.headline.unit === 'FoS' ? 2 : 1)}
                      <span className="text-[0.4em] font-medium text-[var(--muted)] ml-1.5 align-baseline">{detail.headline.unit}</span>
                    </p>
                    <p className="text-[13px] text-[var(--muted)] mt-2">{detail.headline.note}</p>
                  </div>
                  {detail.kind === 'coverage' ? (
                    <Ring value={detail.headline.value} label="usable" />
                  ) : (
                    <span
                      className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full shrink-0"
                      style={{
                        background: detail.headline.level === 'anomaly' ? 'var(--amber-soft)' : 'var(--accent-soft)',
                        color: detail.headline.level === 'anomaly' ? 'var(--amber)' : 'var(--accent)',
                      }}
                    >
                      {detail.headline.level === 'anomaly' ? 'Needs review' : detail.headline.level === 'watch' ? 'Watch' : 'Within baseline'}
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  {detail.kind === 'ground' ? (
                    <TrendChart
                      data={detail.series.map((row) => ({ date: row.date, value: row.value }))}
                      baseline={detail.metrics.baseline}
                      height={210}
                      anomalyLabel={detail.headline.level === 'anomaly' ? 'Anomaly' : undefined}
                    />
                  ) : detail.kind === 'slope' ? (
                    <TrendChart
                      data={detail.series.map((row) => ({ date: row.date, value: row.value }))}
                      baseline={1.3}
                      color={COLORS.slope}
                      unit="FoS"
                      decimals={2}
                      height={210}
                    />
                  ) : detail.kind === 'rainfall' ? (
                    <RainfallBars
                      values={detail.series.slice(-7).map((row) => row.value)}
                      labels={detail.series.slice(-7).map((row) => String(new Date(row.date).getUTCDate()).padStart(2, '0'))}
                      height={150}
                      color="#a9c8dd"
                      highlight="#2b6cb0"
                    />
                  ) : (
                    <TrendChart
                      data={detail.series.map((row) => ({ date: row.date, value: row.value }))}
                      color={COLORS[detail.kind] || '#0f766e'}
                      unit={detail.meta.unit}
                      decimals={detail.kind === 'environmental' ? 3 : 1}
                      height={210}
                    />
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--line)] grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Velocity', value: `${detail.metrics.velocity.toFixed(2)} mm/day` },
                    { label: 'Acceleration', value: `${detail.metrics.acceleration >= 0 ? '+' : ''}${detail.metrics.acceleration.toFixed(2)} mm/day²` },
                    { label: 'Cumulative change', value: `${detail.metrics.cumulative.toFixed(1)} mm` },
                    { label: 'FoS', value: detail.metrics.fos.toFixed(2) },
                  ].map((metric) => (
                    <div key={metric.label} className="min-w-0">
                      <p className="text-[10.5px] uppercase tracking-wide text-[var(--faint)]">{metric.label}</p>
                      <p className="text-[13px] font-semibold mt-1 tabular">{metric.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {detail.kind === 'ground' && (
                <div className="widget-glass rounded-[24px] p-5 pt-8">
                  <p className="text-[14px] font-semibold mb-1">Movement vs rainfall</p>
                  <p className="text-[12px] text-[var(--muted)] mb-2">Do wet days precede movement?</p>
                  <DualChart
                    a={detail.series.map((row) => row.value)}
                    b={detail.series.map((row) => row.secondary)}
                    labels={detail.series.map((row) => String(new Date(row.date).getUTCDate()).padStart(2, '0'))}
                  />
                </div>
              )}

              {detail.kind === 'rainfall' && (
                <div className="widget-glass rounded-[24px] p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-semibold">Sump level</p>
                    <p className="text-[12px] text-[var(--muted)]">{detail.zone.label} • runoff low — drains clear</p>
                  </div>
                  <Ring value={detail.metrics.water} label="full" color="#2b6cb0" />
                </div>
              )}

              <section>
                <h2 className="text-[17px] font-semibold text-white">Interpretation</h2>
                <p className="text-[14px] leading-relaxed text-white/80 mt-2">{detail.interpretation}</p>
              </section>

              <section>
                <h2 className="text-[17px] font-semibold text-white">Related intelligence</h2>
                <div className="mt-1">
                  {detail.related.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onOpenDetail(item.kind, item.zone)}
                      className="w-full flex justify-between items-center py-3.5 border-b border-white/20 text-left text-white"
                    >
                      <span className="text-[14px]">
                        {item.title}
                        <span className="block text-[12px] text-white/70">{item.sub}</span>
                      </span>
                      <ChevronRight size={17} className="text-white/70" />
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className="min-w-0 space-y-4 mt-6 lg:mt-0">
              <section className="widget-glass rounded-[24px] overflow-hidden">
                <div className="p-4">
                  <h2 className="text-[17px] font-semibold text-white">Visual evidence</h2>
                  <p className="text-[13px] text-white/70 mt-1 leading-relaxed">
                    Schematic of the monitored zone. The highlighted area is where the change was detected.
                  </p>
                </div>
                <OsmMap
                  latitude={snapshot.mine.latitude}
                  longitude={snapshot.mine.longitude}
                  extentKm={Math.max(0.35, Math.sqrt(snapshot.mine.areaHa * 10000) / 2000)}
                  boundary={snapshot.mine.boundary}
                  signals={snapshot.signals}
                  selected={detail.zone.code}
                  height={260}
                />
                <div className="p-4 pt-2">
                  <button
                    onClick={() => onOpenMap(detail.zone.code)}
                    className="text-[12.5px] font-medium text-[var(--accent)] flex items-center gap-1"
                  >
                    Open in spatial exploration <ArrowUpRight size={14} />
                  </button>
                </div>
              </section>

              <section className="widget-glass rounded-[24px] p-4">
                <h2 className="text-[14px] font-semibold">Data quality & limitations</h2>
                <dl className="mt-3 grid grid-cols-2 gap-y-2.5 gap-x-4">
                  {[
                    ['Source', detail.provenance.source],
                    ['Observed', `${formatDate(detail.provenance.observedAt)} ${formatTime(detail.provenance.observedAt)} UTC`],
                    ['Coverage', detail.provenance.coverage],
                    ['Baseline', detail.provenance.basePeriod],
                    ['Cloud', `${detail.metrics.cloud.toFixed(0)}%`],
                    ['Valid pixels', `${detail.metrics.validPixels.toFixed(0)}%`],
                    ['Confidence', detail.provenance.humanReview === 'Pending' ? 'Medium — awaiting review' : 'Medium'],
                    ['Human review', detail.provenance.humanReview],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-[10.5px] uppercase tracking-wide text-[var(--faint)]">{label}</dt>
                      <dd className="text-[12px] mt-0.5 leading-snug [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-[12px] leading-relaxed text-[var(--muted)] mt-3 pt-3 border-t border-[var(--line)]">
                  {detail.provenance.limitations} Detected change is not a confirmed hazard. Line-of-sight movement
                  requires field verification before any operational decision.
                </p>
              </section>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => onOpenMap(detail.zone.code)}
                  className="h-12 rounded-full bg-white text-[var(--ink)] text-[14px] font-medium"
                >
                  Open in Map
                </button>
                <button
                  onClick={() => onOpenAsk(`Context: ${snapshot.mine.name} • ${detail.zone.label} • ${TITLES[detail.kind]}`)}
                  className="h-12 rounded-full bg-white/12 border border-white/20 text-white text-[14px] font-medium flex items-center justify-center gap-1.5 backdrop-blur"
                >
                  <Sparkles size={15} /> Ask about this
                </button>
                <button
                  disabled={busy}
                  onClick={() => create('Investigation', `Investigation — ${detail.zone.name} ${TITLES[detail.kind].toLowerCase()}`)}
                  className="h-12 rounded-full bg-[var(--accent)] text-white text-[14px] font-medium disabled:opacity-60"
                >
                  {busy ? 'Saving…' : 'Create Investigation'}
                </button>
                <button
                  disabled={busy}
                  onClick={() => create('Report', `Report — ${snapshot.mine.name} ${TITLES[detail.kind].toLowerCase()}`)}
                  className="h-12 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium disabled:opacity-60"
                >
                  {busy ? 'Saving…' : 'Generate Report'}
                </button>
              </div>
            </div>
          </div>

          <button onClick={onOpenRecords} className="w-full mt-6 text-[13px] font-medium text-white py-2">
            View Records
          </button>
        </>
      )}
    </main>
  );
}
