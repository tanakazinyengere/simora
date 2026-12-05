import { useMemo, useRef } from 'react';
import {
  ArrowUpRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Droplets,
  Eye,
  Gauge,
  Leaf,
  Map as MapIcon,
  Mountain,
  Search,
  Sparkles,
  Thermometer,
  Truck,
  Wind,
  Zap,
} from 'lucide-react';
import type { MineListItem, Snapshot } from '../lib/api';
import { countdown, formatDate, formatTime, relativeAge } from '../lib/api';
import OsmMap from '../components/OsmMap';
import { Compass, DualChart, FosScale, RainfallBars, Ring, Sparkline, TrendChart, ZoneBars, compassPoint } from '../components/Charts';

type Props = {
  snapshot: Snapshot;
  mines: MineListItem[];
  mineIndex: number;
  onOpenDetail: (kind: string, zone?: string) => void;
  onOpenMap: (zone?: string) => void;
  onOpenRecords: () => void;
  onOpenAsk: (context?: string) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenMineSwitcher: () => void;
  onSwipeMine: (dir: number) => void;
};

const dotFor = (category: string) => {
  if (category.startsWith('Ground')) return '#a8540a';
  if (category.startsWith('Surface') || category.startsWith('Rain')) return '#2b6cb0';
  if (category.startsWith('Dust')) return '#e8b44a';
  return '#0f766e';
};

const kindForChange = (category: string) => {
  if (category.startsWith('Ground')) return 'ground';
  if (category.startsWith('Surface')) return 'water';
  if (category.startsWith('Dust')) return 'air';
  if (category.startsWith('Vegetation')) return 'environmental';
  return 'rainfall';
};

const levelTone = (level: string) =>
  level === 'anomaly'
    ? { bg: 'var(--amber-soft)', fg: 'var(--amber)', label: 'Needs review' }
    : level === 'watch'
      ? { bg: '#fbf3e2', fg: '#8a6209', label: 'Watch' }
      : { bg: 'var(--accent-soft)', fg: 'var(--accent)', label: 'Within baseline' };

export default function Overview({
  snapshot,
  mines,
  mineIndex,
  onOpenDetail,
  onOpenMap,
  onOpenRecords,
  onOpenAsk,
  onOpenSearch,
  onOpenAccount,
  onOpenMineSwitcher,
  onSwipeMine,
}: Props) {
  const { mine, primary, weather, status, coverage, forecast, zones, history } = snapshot;
  const railRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; active: boolean }>({ x: 0, active: false });

  const scrollRail = (id: string, dir: number) => {
    const node = document.getElementById(id);
    node?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  const last7Labels = useMemo(() => {
    const end = new Date(status.asOf);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(end.getTime() - (6 - i) * 86_400_000);
      return String(d.getDate()).padStart(2, '0');
    });
  }, [status.asOf]);

  const trend = primary.series.map((row) => ({ date: row.date, value: row.displacement }));
  const vegTrend = primary.series.map((row) => row.ndvi);
  const tone = levelTone(primary.ground.level);
  const nextPassLabel = `${Math.max(1, Math.round((new Date(coverage.nextPass).getTime() - new Date(coverage.lastPass).getTime()) / 3_600_000))}h window`;

  return (
    <main className="fade-in">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-white/75">
          {status.needsReview > 0
            ? `${status.needsReview} item${status.needsReview === 1 ? '' : 's'} need${status.needsReview === 1 ? 's' : ''} review`
            : 'No items need review'}
        </p>
        <span className="text-[12px] text-white/70 bg-white/12 border border-white/15 rounded-full px-3 py-1.5 shrink-0 backdrop-blur">
          {formatDate(status.asOf)} · {formatTime(status.asOf)}
        </span>
      </div>

      {/* ---------- opening intelligence ---------- */}
      <section className="mt-5 sm:mt-7 lg:grid lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:items-start">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-white/75">{snapshot.headline.kicker}</p>
          <h1 className="text-[clamp(2.35rem,9vw,4.2rem)] lg:text-[clamp(2.5rem,4vw,3.7rem)] leading-[1.02] font-semibold tracking-[-0.04em] mt-2 text-white drop-shadow-sm">
            {snapshot.headline.title}
          </h1>
          <p className="text-[18px] sm:text-[21px] font-medium mt-3 text-white">{snapshot.headline.subject}</p>
          <p className="text-[15px] sm:text-[17px] leading-relaxed text-white/80 mt-2 max-w-[620px]">
            {snapshot.headline.detail}
          </p>
        </div>

        <div className="min-w-0">
          <div className="mt-5 lg:mt-1 rounded-[26px] overflow-hidden shadow-soft border border-white/40 bg-white">
            <OsmMap
              latitude={mine.latitude}
              longitude={mine.longitude}
              extentKm={Math.max(0.35, Math.sqrt(mine.areaHa * 10000) / 2000)}
              boundary={mine.boundary}
              signals={snapshot.signals}
              selected={primary.zoneCode}
              onZone={(code) => onOpenDetail('ground', code)}
              height={420}
            />
          </div>

          <div className="mt-3 flex items-start justify-between gap-3">
            <p className="text-[12px] text-white/70 leading-relaxed">{status.evidence}</p>
            <button
              onClick={() => onOpenDetail('ground')}
              className="shrink-0 text-[12px] font-medium text-white bg-white/15 backdrop-blur rounded-full px-2.5 py-1 flex items-center gap-0.5"
            >
              Evidence <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* ---------- review bar ---------- */}
      {snapshot.alerts[0] && (
        <button
          onClick={() =>
            onOpenDetail(
              snapshot.alerts[0].category === 'ground' ? 'ground' : snapshot.alerts[0].category,
              snapshot.alerts[0].zoneId ? snapshot.alerts[0].zoneId.split('_').pop() : undefined,
            )
          }
          className="mt-5 w-full text-left widget-glass rounded-[20px] px-4 py-3.5 flex items-center gap-3"
        >
          <span
            className="w-8 h-8 rounded-full bg-white grid place-items-center shrink-0"
            style={{ color: snapshot.alerts[0].severity === 'review' ? 'var(--amber)' : 'var(--accent)' }}
          >
            <Bell size={16} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-semibold leading-snug [overflow-wrap:anywhere]">
              {snapshot.alerts[0].title} — {snapshot.alerts[0].detail}
            </span>
            <span className="block text-[12px] text-[var(--muted)] mt-0.5">
              {relativeAge(status.asOf)} • {snapshot.alerts[0].zoneLabel || 'Mine-wide'} • human review pending
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0" style={{ color: 'var(--amber)' }} />
        </button>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 lg:items-start">
        <div className="min-w-0">
      {/* ---------- significant changes ---------- */}
      <Section
        title="Significant changes"
        sub="Ranked by size, location and growth"
        action={
          <Pill onClick={() => onOpenDetail('ground')}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <div className="mt-3 divide-y divide-[var(--line)] widget-glass rounded-[24px] px-4">
          {snapshot.significantChanges.length === 0 && (
            <p className="py-4 text-[13px] text-[var(--muted)]">No indicator moved beyond its normal range this pass.</p>
          )}
          {snapshot.significantChanges.map((change) => (
            <button
              key={change.id}
              onClick={() => onOpenDetail(kindForChange(change.category))}
              className="w-full flex items-center gap-3 py-3.5 text-left"
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: dotFor(change.category) }} />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-medium">{change.label}</span>
                <span className="block text-[12px] text-[var(--faint)] mt-0.5">{change.sub}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-[15px] font-semibold tabular">{change.value}</span>
                <span className="block text-[11px] text-[var(--faint)]">Change</span>
              </span>
              <ChevronRight size={16} className="text-[var(--faint)]" />
            </button>
          ))}
        </div>
      </Section>

      {/* ---------- next hours ---------- */}
      <Section
        title="Next hours"
        sub="Ground + rainfall • swipe sideways"
        action={
          <div className="hidden sm:flex gap-1">
            <RoundBtn label="Scroll forecast left" onClick={() => scrollRail('rail-forecast', -1)}>
              <ChevronLeft size={17} />
            </RoundBtn>
            <RoundBtn label="Scroll forecast right" onClick={() => scrollRail('rail-forecast', 1)}>
              <ChevronRight size={17} />
            </RoundBtn>
          </div>
        }
      >
        <div
          id="rail-forecast"
          className="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1 lg:grid lg:grid-cols-5 lg:gap-3 lg:overflow-visible lg:mx-0 lg:px-0"
        >
          {[...forecast.windows, forecast.week].map((window) => (
            <div key={window.key} className="shrink-0 w-[158px] text-left widget-glass rounded-[22px] p-4 lg:w-auto">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">{window.label}</span>
              <span className="block text-[24px] font-semibold mt-2 leading-none tabular">{window.ground.toFixed(1)} mm</span>
              <span className="block text-[12px] text-[var(--muted)] mt-1">Ground</span>
              <span className="block text-[15px] font-semibold mt-2">
                Rain {window.rain.toFixed(1)} mm{window.temp !== null ? ` • ${window.temp}°C` : ''}
              </span>
              <span className="block text-[11px] text-[var(--faint)] mt-1">{window.note}</span>
            </div>
          ))}
        </div>
        <p className="text-[12px] text-white/70 mt-1 flex items-center gap-1">
          Swipe sideways <ChevronRight size={13} /> model projection from current velocity, not an observation
        </p>
      </Section>

      {/* ---------- widgets ---------- */}
      <Section title="Widgets" sub="Tap any widget for evidence">
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-4">
          <button
            onClick={() => onOpenDetail('ground')}
            className="col-span-2 sm:col-span-4 text-left widget-glass rounded-[26px] p-5"
          >
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[13px] text-[var(--muted)]">Ground Movement • Displacement</p>
                <p className="text-[clamp(2.6rem,11vw,3.6rem)] leading-none font-semibold tracking-[-0.04em] mt-1 tabular">
                  {primary.ground.value.toFixed(1)} mm
                </p>
                <p className="text-[13px] text-[var(--muted)] mt-1.5">
                  {primary.ground.delta >= 0 ? 'Above' : 'Below'} baseline in {primary.zoneLabel}
                </p>
              </div>
              <span
                className="text-[13px] font-semibold px-3 py-1.5 rounded-full shrink-0 tabular"
                style={{ background: tone.bg, color: tone.fg }}
              >
                {primary.ground.delta >= 0 ? '+' : ''}
                {primary.ground.delta.toFixed(1)} mm
              </span>
            </div>
            <div className="mt-2">
              <TrendChart
                data={trend}
                baseline={primary.ground.baseline}
                height={188}
                anomalyLabel={primary.ground.level === 'anomaly' ? 'Anomaly' : undefined}
              />
            </div>
            <div className="mt-1">
              <div className="flex h-2.5 rounded-full overflow-hidden gap-[2px]">
                {primary.series.slice(-12).map((row) => {
                  const intensity = Math.min(1, row.displacement / Math.max(0.1, primary.ground.value));
                  return (
                    <span
                      key={row.date}
                      className="flex-1 rounded-sm"
                      style={{ background: `rgba(15,118,110,${0.14 + intensity * 0.62})` }}
                      title={`${formatDate(row.date)} · ${row.displacement.toFixed(1)} mm`}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[11px] text-[var(--faint)] mt-1.5">
                <span>Low</span>
                <span>{primary.zoneLabel} peak</span>
                <span>High</span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--line)] flex divide-x divide-[var(--line)]">
              {[
                { label: 'Velocity', value: `${primary.ground.velocity.toFixed(2)} mm/day` },
                { label: 'Acceleration', value: `${primary.ground.acceleration >= 0 ? '+' : ''}${primary.ground.acceleration.toFixed(2)} mm/day²` },
                { label: 'Cumulative change', value: `${primary.ground.cumulative.toFixed(1)} mm` },
              ].map((metric) => (
                <div key={metric.label} className="flex-1 px-2 first:pl-0 min-w-0">
                  <p className="text-[11px] uppercase tracking-wide text-[var(--faint)]">{metric.label}</p>
                  <p className="text-[13px] sm:text-[14px] font-semibold mt-1 tabular">{metric.value}</p>
                </div>
              ))}
            </div>
          </button>

          <button
            onClick={() => onOpenDetail('rainfall')}
            className="col-span-2 sm:col-span-4 text-left widget-glass rounded-[26px] p-5"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span>
                <span className="block text-[13px] text-[var(--muted)]">Rainfall • Last 24 hours</span>
                <span className="block text-[34px] font-semibold tracking-[-0.03em] mt-1 tabular">
                  {primary.rainfall.last24.toFixed(1)} mm
                </span>
                <span className="block text-[13px] text-[var(--muted)]">
                  {primary.rainfall.last24 > 2 ? 'Rain in the last 24 hours' : primary.rainfall.last24 > 0.1 ? 'Light rain in the last 24 hours' : 'Dry in the last 24 hours'}
                </span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-[13px] font-semibold">Water level</span>
                <span className="block text-[19px] font-semibold text-[#2b6cb0] tabular">{primary.water.level}%</span>
              </span>
            </div>
            <div className="mt-3">
              <RainfallBars values={primary.rainfall.last7} labels={last7Labels} />
            </div>
            <p className="text-[11px] text-[var(--faint)] mt-2">
              {primary.rainfall.weekTotal.toFixed(1)} mm this week • baseline {primary.rainfall.baseline.toFixed(1)} mm/day
            </p>
          </button>

          <Small
            icon={<Thermometer size={18} className="text-[var(--accent)]" />}
            value={`${weather.temperature}°C`}
            label="Temperature"
            note={weather.condition}
            spark={primary.series.map((r) => r.water)}
          />
          <Small
            icon={<Wind size={18} className="text-[var(--accent)]" />}
            value={`${weather.windKph} km/h ${compassPoint(weather.windDeg)}`}
            label="Wind"
            note={`From ${compassPoint(weather.windDeg)} • ${weather.windDeg}°`}
          />
          <Small
            icon={<Eye size={18} className="text-[var(--accent)]" />}
            value={`${weather.humidity}%`}
            label="Humidity"
            note={weather.humidity >= 70 ? 'High' : weather.humidity <= 40 ? 'Low' : 'Moderate'}
            spark={primary.series.map((r) => r.ndvi)}
            sparkColor="#2b6cb0"
          />
          <Small
            icon={<CloudRain size={18} className="text-[var(--amber)]" />}
            value={`${weather.pm10} µg/m³`}
            label="Dust • PM10"
            note={`${weather.dust} • PM2.5 ${weather.pm25} µg/m³`}
          />
          <button onClick={() => onOpenDetail('water')} className="text-left widget-glass rounded-[24px] p-4 min-h-[158px]">
            <Droplets size={18} className="text-[#2b6cb0]" />
            <p className="text-[26px] font-semibold mt-2 leading-none tabular">{primary.water.level}%</p>
            <p className="text-[12px] font-medium mt-1.5">Water Level • {primary.zoneLabel}</p>
            <p className="text-[11px] text-[var(--faint)] mt-0.5">
              {primary.water.delta >= 0 ? '+' : ''}
              {primary.water.delta}% vs baseline
            </p>
            <div className="h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-[#2b6cb0] transition-all duration-700" style={{ width: `${primary.water.level}%` }} />
            </div>
          </button>
          <button onClick={() => onOpenDetail('slope')} className="text-left widget-glass rounded-[24px] p-4 min-h-[158px]">
            <Mountain size={18} className="text-[var(--accent)]" />
            <p className="text-[26px] font-semibold mt-2 leading-none tabular">{primary.fos.toFixed(2)}</p>
            <p className="text-[12px] font-medium mt-1.5">Slope Stability</p>
            <p className="text-[11px] text-[var(--faint)] mt-0.5">{primary.fos < 1.3 ? 'Caution' : 'Within tolerance'} • FoS</p>
            <div className="mt-3">
              <FosScale value={primary.fos} />
            </div>
          </button>
          <Small
            icon={<Zap size={18} className="text-[#2b6cb0]" />}
            value={`M ${primary.seismic.toFixed(1)}`}
            label="Seismic"
            note="Peak ground velocity"
          />
          <button onClick={() => onOpenDetail('environmental')} className="text-left widget-glass rounded-[24px] p-4 min-h-[138px]">
            <Truck size={18} className="text-[var(--accent)]" />
            <p className="text-[18px] font-semibold mt-3 leading-tight">
              {snapshot.operations.fleetActive} of {snapshot.operations.fleetTotal} active
            </p>
            <p className="text-[12px] font-medium mt-1.5">Equipment</p>
            <p className="text-[11px] text-[var(--faint)] mt-0.5">{snapshot.operations.haulRoad}</p>
          </button>
          <button onClick={() => onOpenDetail('coverage')} className="text-left widget-glass rounded-[24px] p-4">
            <p className="text-[12px] text-[var(--faint)]">Coverage • Freshness</p>
            <p className="text-[22px] font-semibold mt-1 tabular">{coverage.percent}%</p>
            <p className="text-[12px] text-[var(--muted)] mt-1">
              Sensors {coverage.sensorsOnline}% • Next {nextPassLabel}
            </p>
            <div className="h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-[var(--accent)] transition-all duration-700" style={{ width: `${coverage.percent}%` }} />
            </div>
          </button>
          <div className="col-span-2 sm:col-span-4 widget-glass rounded-[24px] p-4 flex items-center gap-4">
            <Compass deg={weather.windDeg} kph={weather.windKph} note={`Wind from ${weather.windDeg}°. ${weather.dustNote}.`} />
            <div className="ml-auto flex gap-5 text-right">
              <div>
                <p className="text-[12px] text-[var(--muted)]">PM10</p>
                <p className="text-[18px] font-semibold tabular">{weather.pm10} µg/m³</p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--muted)]">PM2.5</p>
                <p className="text-[18px] font-semibold tabular">{weather.pm25} µg/m³</p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--muted)]">Dust</p>
                <p className="text-[14px] font-semibold">{weather.dust}</p>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------- zones ---------- */}
      <Section
        title="Monitoring Zones"
        sub="Swipe to compare zones"
        action={
          <div className="hidden sm:flex gap-1">
            <RoundBtn label="Scroll zones left" onClick={() => scrollRail('rail-zones', -1)}>
              <ChevronLeft size={17} />
            </RoundBtn>
            <RoundBtn label="Scroll zones right" onClick={() => scrollRail('rail-zones', 1)}>
              <ChevronRight size={17} />
            </RoundBtn>
          </div>
        }
      >
        <div id="rail-zones" className="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1 lg:grid lg:grid-cols-4 lg:gap-3 lg:overflow-visible lg:mx-0 lg:px-0">
          {zones.map((zone) => {
            const ztone = levelTone(zone.level);
            return (
              <button
                key={zone.code}
                onClick={() => onOpenDetail('ground', zone.code)}
                className="shrink-0 w-[210px] text-left widget-glass rounded-[22px] p-4 lg:w-auto"
              >
                <span className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: ztone.fg }}>
                  {zone.zoneLabel || zone.label}
                </span>
                <span className="block text-[19px] font-semibold mt-2">{zone.name}</span>
                <span className="block text-[12px] text-[var(--muted)] mt-0.5">
                  {zone.groundLabel || zone.status} • FoS {zone.fos?.toFixed(2) ?? '—'}
                </span>
                <span className="block text-[24px] font-semibold mt-3 tabular">{(zone.displacement ?? 0).toFixed(1)} mm</span>
                <span className="block text-[11px] text-[var(--faint)]">Displacement</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 widget-glass rounded-[20px] p-4">
          <ZoneBars zones={zones} />
        </div>
      </Section>

      <div className="lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      {/* ---------- environment + operations ---------- */}
      <Section
        title="Weather & Environment"
        sub="Vegetation and conditions"
        action={
          <Pill onClick={() => onOpenDetail('environmental')}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <button
          onClick={() => onOpenDetail('environmental')}
          className="w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-3.5 flex items-center gap-3"
        >
          <Leaf size={17} className="text-[var(--accent)] shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-medium">Vegetation change</span>
            <span className="block text-[12px] text-[var(--faint)]">
              {primary.zoneLabel} • seasonal baseline • NDVI {primary.vegetation.ndvi}
            </span>
          </span>
          <Sparkline values={vegTrend} />
          <span className="text-[15px] font-semibold tabular">
            {primary.vegetation.percentChange > 0 ? '+' : ''}
            {primary.vegetation.percentChange}%
          </span>
        </button>
      </Section>

      <Section
        title="Equipment & Operations"
        sub="Fleet, haul road and plant"
        action={
          <Pill onClick={() => onOpenDetail('coverage')}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <div className="mt-3 widget-glass rounded-[24px] px-4 py-3.5 grid sm:grid-cols-3 gap-3">
          {[
            ['Haul road', snapshot.operations.haulRoad],
            ['Crusher', `${snapshot.operations.plant} • ${snapshot.operations.crusherLoad}% load`],
            ['Fleet', `${snapshot.operations.fleetActive} of ${snapshot.operations.fleetTotal} • ${snapshot.operations.shifts}`],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-[12px] text-[var(--faint)]">{label}</p>
              <p className="text-[13px] font-semibold mt-0.5 [overflow-wrap:anywhere]">{value}</p>
            </div>
          ))}
        </div>
      </Section>
      </div>

      {/* ---------- observations ---------- */}
      <Section
        title="Recent Observations"
        sub="Swipe through investigations"
        action={
          <div className="hidden sm:flex gap-1">
            <RoundBtn label="Scroll observations left" onClick={() => scrollRail('rail-obs', -1)}>
              <ChevronLeft size={17} />
            </RoundBtn>
            <RoundBtn label="Scroll observations right" onClick={() => scrollRail('rail-obs', 1)}>
              <ChevronRight size={17} />
            </RoundBtn>
          </div>
        }
      >
        <div id="rail-obs" className="rail flex gap-3 overflow-x-auto no-scrollbar -mx-5 sm:-mx-8 px-5 sm:px-8 pt-3 pb-1 lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible lg:mx-0 lg:px-0">
          {snapshot.alerts.map((alert) => (
            <button
              key={alert.id}
              onClick={() => onOpenDetail(alert.category === 'ground' ? 'ground' : alert.category, alert.zoneId ? alert.zoneId.split('_').pop() : undefined)}
              className="shrink-0 w-[250px] text-left widget-glass rounded-[22px] p-4 lg:w-auto"
            >
              <span
                className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full"
                style={{
                  background: alert.severity === 'review' ? 'var(--amber-soft)' : 'var(--accent-soft)',
                  color: alert.severity === 'review' ? 'var(--amber)' : 'var(--accent)',
                }}
              >
                {alert.severity === 'review' ? 'Needs review' : 'Watch'}
              </span>
              <span className="block text-[15px] font-semibold leading-snug mt-3 [overflow-wrap:anywhere]">{alert.title}</span>
              <span className="block text-[12px] text-[var(--faint)] mt-1.5">{alert.detail}</span>
              <span className="block text-[12px] text-[var(--muted)] mt-1">{relativeAge(alert.createdAt)}</span>
            </button>
          ))}
          <button onClick={onOpenRecords} className="shrink-0 w-[160px] widget-glass rounded-[22px] p-4 text-left lg:w-auto">
            <span className="block text-[15px] font-semibold">View Records</span>
            <span className="block text-[12px] text-[var(--muted)] mt-1">{snapshot.records.total} saved</span>
            <span className="block text-[13px] font-medium text-[var(--accent)] mt-3">Open →</span>
          </button>
        </div>
      </Section>

      <div className="lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      {/* ---------- spatial ---------- */}
      <Section
        title="Spatial Intelligence Preview"
        sub="Zones, boundary and observation pins"
        action={
          <Pill onClick={() => onOpenMap()}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <button onClick={() => onOpenMap()} className="w-full text-left mt-3 widget-glass rounded-[26px] overflow-hidden">
          <div className="p-4 flex items-center justify-between">
            <span>
              <span className="block text-[17px] font-semibold">Site layout</span>
              <span className="block text-[13px] text-[var(--muted)] mt-0.5">Geographic map preview</span>
            </span>
            <span className="text-[13px] font-medium text-[var(--accent)] flex items-center gap-1">
              Open map <ArrowUpRight size={15} />
            </span>
          </div>
          <OsmMap
            latitude={mine.latitude}
            longitude={mine.longitude}
            extentKm={Math.max(0.35, Math.sqrt(mine.areaHa * 10000) / 2000)}
            boundary={mine.boundary}
            signals={snapshot.signals}
            selected={primary.zoneCode}
            height={320}
          />
        </button>
      </Section>

      {/* ---------- history ---------- */}
      <Section
        title="Historical Trends"
        sub="Monthly movement and rainfall"
        action={
          <Pill onClick={() => onOpenDetail('ground')}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <div className="mt-3 widget-glass rounded-[26px] p-5 pt-8 overflow-x-auto">
          <div className="min-w-[520px]">
            <DualChart
              a={history.map((m) => m.movement)}
              b={history.map((m) => m.rainfall)}
              labels={history.map((m) => m.label)}
              height={190}
            />
          </div>
          <p className="text-[11.5px] text-[var(--muted)] mt-2">
            Rainfall shown scaled for comparison. Movement baseline {primary.ground.baseline.toFixed(1)} mm over {snapshot.provenance.basePeriod}.
          </p>
        </div>
      </Section>
      </div>

      {/* ---------- records ---------- */}
      <Section
        title="Reports & Documents"
        sub="Latest generated records"
        action={
          <Pill onClick={onOpenRecords}>
            Open <ChevronRight size={14} />
          </Pill>
        }
      >
        <button onClick={onOpenRecords} className="w-full text-left mt-3 widget-glass rounded-[24px] px-4 py-4 flex items-center gap-3">
          <span className="w-9 h-9 rounded-full bg-[var(--accent-soft)] grid place-items-center shrink-0 text-[var(--accent)]">
            <Gauge size={17} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-medium">
              {snapshot.records.investigations} investigation{snapshot.records.investigations === 1 ? '' : 's'} ·{' '}
              {snapshot.records.reports} report{snapshot.records.reports === 1 ? '' : 's'}
            </span>
            <span className="block text-[12px] text-[var(--faint)] mt-0.5">
              {snapshot.records.documents} document{snapshot.records.documents === 1 ? '' : 's'} • linked to evidence
            </span>
          </span>
          <ChevronRight size={17} className="text-[var(--faint)]" />
        </button>
      </Section>

        </div>
        <aside className="hidden lg:block sticky top-6 space-y-5">
          <div className="widget-glass rounded-[24px] p-4">
            <p className="text-[12px] text-[var(--faint)]">Site layout</p>
            <OsmMap
              latitude={mine.latitude}
              longitude={mine.longitude}
              extentKm={Math.max(0.35, Math.sqrt(mine.areaHa * 10000) / 2000)}
              boundary={mine.boundary}
              signals={snapshot.signals}
              selected={primary.zoneCode}
              height={240}
            />
            <button onClick={() => onOpenMap()} className="mt-3 w-full h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-semibold">
              Open full map
            </button>
          </div>
          <div className="widget-glass rounded-[24px] p-4">
            <p className="text-[12px] text-[var(--faint)]">Weather</p>
            <p className="text-[24px] font-semibold mt-1 tabular">{weather.temperature}°C</p>
            <p className="text-[12px] text-[var(--muted)]">{weather.condition}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
              <div><span className="text-[var(--faint)]">Wind</span><p className="font-semibold">{weather.windKph} km/h</p></div>
              <div><span className="text-[var(--faint)]">Humidity</span><p className="font-semibold">{weather.humidity}%</p></div>
              <div><span className="text-[var(--faint)]">PM10</span><p className="font-semibold">{weather.pm10} µg/m³</p></div>
              <div><span className="text-[var(--faint)]">Dust</span><p className="font-semibold">{weather.dust}</p></div>
            </div>
          </div>
          <div className="widget-glass rounded-[24px] p-4">
            <p className="text-[12px] text-[var(--faint)]">Operations</p>
            <p className="text-[18px] font-semibold mt-1">{snapshot.operations.fleetActive} of {snapshot.operations.fleetTotal} active</p>
            <p className="text-[12px] text-[var(--muted)] mt-1">{snapshot.operations.haulRoad}</p>
            <p className="text-[12px] text-[var(--muted)]">{snapshot.operations.plant} • {snapshot.operations.crusherLoad}% load</p>
          </div>
          <div className="widget-glass rounded-[24px] p-4">
            <p className="text-[12px] text-[var(--faint)]">Coverage</p>
            <p className="text-[22px] font-semibold mt-1 tabular">{coverage.percent}%</p>
            <p className="text-[12px] text-[var(--muted)]">Sensors {coverage.sensorsOnline}% • next pass {nextPassLabel}</p>
            <div className="h-[6px] bg-[#e2e7ea] rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-[var(--accent)] transition-all duration-700" style={{ width: `${coverage.percent}%` }} />
            </div>
          </div>
          <button onClick={onOpenRecords} className="w-full widget-glass rounded-[24px] p-4 text-left">
            <p className="text-[14px] font-semibold">Reports & documents</p>
            <p className="text-[12px] text-[var(--muted)] mt-1">{snapshot.records.total} saved records</p>
          </button>
        </aside>
      </div>
      <p className="mt-8 text-[12px] leading-relaxed text-white/60 border-t border-white/15 pt-4">
        Evidence is shown with its source and limits. An anomaly is not shown as a confirmed hazard.
        <br />
        {snapshot.provenance.source}. Baseline: {snapshot.provenance.basePeriod}. Human review: {snapshot.provenance.humanReview}.
      </p>

      {/* ---------- dock ---------- */}
      <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none lg:hidden">
        <div className="mx-auto max-w-[860px] px-4 sm:px-8 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto flex items-center gap-2 bg-[rgba(18,34,46,.86)] backdrop-blur-xl border border-white/15 shadow-soft rounded-full p-2">
            <button
              onClick={() => onOpenMap(primary.zoneCode)}
              className="w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0"
              aria-label="Open map"
            >
              <MapIcon size={20} />
            </button>
            <button
              onPointerDown={(event) => {
                pointer.current = { x: event.clientX, active: true };
              }}
              onPointerUp={(event) => {
                if (!pointer.current.active) return;
                const dx = event.clientX - pointer.current.x;
                pointer.current.active = false;
                if (Math.abs(dx) > 46) onSwipeMine(dx > 0 ? -1 : 1);
                else onOpenSearch();
              }}
              onPointerCancel={() => {
                pointer.current.active = false;
              }}
              className="flex-1 min-w-0 h-12 rounded-full bg-white/10 px-3 flex items-center gap-3 touch-pan-y select-none"
              aria-label={`Mine pages. Swipe to change mine, tap to search. Currently ${mine.name}`}
            >
              <Search size={18} className="text-white shrink-0" />
              <span className="flex-1 flex items-center justify-center gap-2" aria-hidden="true">
                {mines.map((item, index) => (
                  <span
                    key={item.id}
                    className={`rounded-full transition-all ${index === mineIndex ? 'w-8 h-2.5 bg-white' : 'w-2.5 h-2.5 bg-white/40'}`}
                  />
                ))}
              </span>
              <span className="text-[12px] font-medium text-white/70 shrink-0 hidden sm:block">Swipe or search</span>
            </button>
            <button
              onClick={onOpenRecords}
              className="w-12 h-12 rounded-full bg-white text-[var(--ink)] grid place-items-center shrink-0"
              aria-label="Records"
            >
              <Sparkles size={19} />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Section({
  title,
  sub,
  action,
  children,
}: {
  title: string;
  sub: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-7">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-white drop-shadow-sm">{title}</h2>
          <p className="text-[12px] text-white/70 mt-0.5">{sub}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Pill({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-[13px] font-medium text-white flex items-center gap-0.5 shrink-0 bg-white/15 backdrop-blur px-2.5 py-1 rounded-full"
    >
      {children}
    </button>
  );
}

function RoundBtn({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center backdrop-blur"
    >
      {children}
    </button>
  );
}

function Small({
  icon,
  value,
  label,
  note,
  spark,
  sparkColor,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  note: string;
  spark?: number[];
  sparkColor?: string;
}) {
  return (
    <div className="text-left widget-glass rounded-[24px] p-4 min-h-[138px]">
      {icon}
      <p className="text-[22px] font-semibold mt-3 leading-none [overflow-wrap:anywhere] tabular">{value}</p>
      <p className="text-[12px] font-medium mt-1.5">{label}</p>
      <p className="text-[11px] text-[var(--faint)] mt-0.5">{note}</p>
      {spark && spark.length > 2 && (
        <div className="mt-2">
          <Sparkline values={spark} color={sparkColor} />
        </div>
      )}
    </div>
  );
}
