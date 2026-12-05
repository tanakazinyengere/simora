import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Layers, List, Sparkles } from 'lucide-react';
import type { Snapshot } from '../lib/api';
import { formatDate, formatTime } from '../lib/api';
import OsmMap from '../components/OsmMap';

type Props = {
  snapshot: Snapshot;
  initialZone?: string;
  onBack: () => void;
  onOpenDetail: (kind: string, zone?: string) => void;
  onOpenAsk: (context: string) => void;
};

const LAYERS = ['Movement', 'Rainfall', 'Environment'] as const;
const WINDOWS = ['Now', '6h', '12h', '24h'] as const;

export default function MapView({ snapshot, initialZone, onBack, onOpenDetail, onOpenAsk }: Props) {
  const [layer, setLayer] = useState<(typeof LAYERS)[number]>('Movement');
  const [showLayers, setShowLayers] = useState(false);
  const [showList, setShowList] = useState(true);
  const [windowKey, setWindowKey] = useState<(typeof WINDOWS)[number]>('Now');
  const [selected, setSelected] = useState<string | null>(initialZone || snapshot.primary.zoneCode);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      () => setLocationStatus('granted'),
      () => setLocationStatus('denied'),
      { timeout: 5000 },
    );
  }, []);

  const zone = useMemo(
    () => snapshot.signals.find((s) => s.code === selected) || snapshot.signals[0],
    [selected, snapshot.signals],
  );

  const observations = snapshot.alerts.filter((alert) =>
    layer === 'Movement' ? alert.category === 'ground' : layer === 'Rainfall' ? ['water', 'rainfall'].includes(alert.category) : ['air', 'environmental'].includes(alert.category),
  );

  return (
    <main className="fade-in">
      <div className="pt-2 flex items-center justify-between gap-3">
        <button onClick={onBack} className="h-10 px-4 rounded-full bg-white/10 border border-white/20 text-white text-[14px] font-medium flex items-center gap-1.5 backdrop-blur">
          <ArrowLeft size={16} /> Done
        </button>
        <div className="flex gap-2">
          <button
            onClick={() => setShowLayers((value) => !value)}
            className={`h-10 px-3.5 rounded-full text-[13px] font-medium flex items-center gap-1.5 backdrop-blur border ${
              showLayers ? 'bg-white text-[var(--ink)] border-white' : 'bg-white/10 text-white border-white/20'
            }`}
          >
            <Layers size={15} /> {layer}
          </button>
          <button
            onClick={() => setShowList((value) => !value)}
            className={`h-10 px-3.5 rounded-full text-[13px] font-medium flex items-center gap-1.5 backdrop-blur border ${
              showList ? 'bg-white text-[var(--ink)] border-white' : 'bg-white/10 text-white border-white/20'
            }`}
          >
            <List size={15} /> List
          </button>
        </div>
      </div>

      {showLayers && (
        <div className="mt-3 widget-glass rounded-[20px] p-2 flex gap-1 slide-up">
          {LAYERS.map((item) => (
            <button
              key={item}
              onClick={() => {
                setLayer(item);
                setShowLayers(false);
              }}
              className={`flex-1 h-10 rounded-full text-[13px] font-medium ${layer === item ? 'bg-[var(--ink)] text-white' : 'text-[var(--ink)]'}`}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 lg:grid lg:grid-cols-[1.35fr_0.65fr] lg:gap-8 lg:items-start">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-white">
            {snapshot.mine.name} • Spatial exploration
          </h1>
          <p className="text-[13px] text-white/75 mt-1">
            {layer} layer • {snapshot.mine.location} • {snapshot.mine.areaHa} ha
          </p>
          {locationStatus === 'denied' && (
            <p className="text-[11.5px] text-[#fcd9a0] mt-1">Location permission denied. Spatial context uses the mine's stored coordinates.</p>
          )}

          <div className="mt-4 widget-glass rounded-[26px] overflow-hidden">
            <OsmMap
              latitude={snapshot.mine.latitude}
              longitude={snapshot.mine.longitude}
              extentKm={Math.max(0.35, Math.sqrt(snapshot.mine.areaHa * 10000) / 2000)}
              boundary={snapshot.mine.boundary}
              signals={snapshot.signals}
              selected={selected}
              onZone={(code) => setSelected(code)}
              height={520}
            />
            {zone && (
              <div className="p-4 flex items-center justify-between border-t border-[var(--line)] gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold">
                    {zone.zoneLabel || zone.label} — {zone.label}
                  </p>
                  <p className="text-[12px] text-[var(--muted)] [overflow-wrap:anywhere]">
                    Movement {zone.displacement.toFixed(1)} mm • FoS {zone.fos.toFixed(2)} • Rain {zone.rainfall.toFixed(1)} mm
                  </p>
                </div>
                <button
                  onClick={() => onOpenDetail('ground', zone.code)}
                  className="h-10 px-4 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium shrink-0"
                >
                  Open detail
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            {WINDOWS.map((item) => (
              <button
                key={item}
                onClick={() => setWindowKey(item)}
                className={`flex-1 h-11 rounded-full text-[13px] font-medium ${
                  windowKey === item ? 'bg-white text-[var(--ink)]' : 'bg-white/10 border border-white/20 text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-white/60 mt-2">
            Showing the {windowKey === 'Now' ? 'latest satellite pass' : `${windowKey} projection`} • observed{' '}
            {formatDate(snapshot.coverage.lastPass)} {formatTime(snapshot.coverage.lastPass)} UTC
          </p>
        </div>

        <div className="min-w-0 space-y-4 mt-6 lg:mt-0">
          {showList && (
            <div className="widget-glass rounded-[24px] p-4 divide-y divide-[var(--line)]">
              <div className="flex items-center justify-between pb-2">
                <p className="text-[13px] font-semibold">Observations in this layer</p>
                <span className="text-[11px] text-[var(--faint)]">{observations.length} listed</span>
              </div>
              {observations.length === 0 && (
                <p className="text-[13px] text-[var(--muted)] py-3">
                  No {layer.toLowerCase()} observation has crossed its threshold. Pins show only listed observations.
                </p>
              )}
              {observations.map((alert) => (
                <button
                  key={alert.id}
                  onClick={() => {
                    const code = alert.zoneId ? alert.zoneId.split('_').pop() || null : null;
                    setSelected(code);
                    if (code) onOpenDetail(alert.category === 'ground' ? 'ground' : alert.category, code);
                  }}
                  className="w-full flex items-center justify-between py-3 text-left gap-3"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Check size={15} className="text-[var(--accent)] shrink-0" />
                    <span className="text-[14px] font-medium [overflow-wrap:anywhere]">{alert.title}</span>
                  </span>
                  <span className="text-[11.5px] text-[var(--faint)] shrink-0 text-right">{alert.detail}</span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => onOpenAsk(`Context: Map • ${snapshot.mine.name} • ${layer} layer`)}
            className="w-full h-11 rounded-full bg-white border border-[var(--line)] text-[14px] font-medium flex items-center justify-center gap-2"
          >
            <Sparkles size={16} /> Ask SIMORA about this area
          </button>
          <p className="text-[12px] text-white/70 leading-relaxed">
            Pins show only listed observations. Zones are projected from the licensed footprint. Base map © OpenStreetMap contributors.
          </p>
        </div>
      </div>
    </main>
  );
}
