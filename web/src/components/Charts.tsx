import { useMemo, useRef, useState } from 'react';
import { formatDate } from '../lib/api';

const PAD = { top: 22, right: 18, bottom: 26, left: 40 };

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    return [min - 0.5, min, min + 0.5];
  }
  const span = max - min;
  const step = Math.pow(10, Math.floor(Math.log10(span / count)));
  const err = span / count / step;
  const mult = err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
  const pad = step * mult;
  const start = Math.floor(min / pad) * pad;
  const end = Math.ceil(max / pad) * pad;
  const ticks: number[] = [];
  for (let v = start; v <= end + pad / 2; v += pad) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/** Monotone-ish Catmull-Rom smoothing, clamped so curves never overshoot wildly. */
export function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 2) return '';
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const t = 0.18;
    const c1x = p1.x + (p2.x - p0.x) * t;
    const c1y = p1.y + (p2.y - p0.y) * t;
    const c2x = p2.x - (p3.x - p1.x) * t;
    const c2y = p2.y - (p3.y - p1.y) * t;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

type Point = { date: string; value: number; secondary?: number };

type TrendProps = {
  data: Point[];
  baseline?: number;
  color?: string;
  unit?: string;
  label?: string;
  height?: number;
  showAxis?: boolean;
  anomalyLabel?: string;
  decimals?: number;
  compare?: { label: string; color: string; values: number[]; key?: string };
  emptyNote?: string;
};

export function TrendChart({
  data,
  baseline,
  color = '#0f766e',
  unit = 'mm',
  height = 190,
  showAxis = true,
  anomalyLabel,
  decimals = 1,
  emptyNote = 'No usable observations in this window.',
}: TrendProps) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const width = 640;
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const gradientId = `grad-${color.replace('#', '')}`;

  const { points, ticks, min, max } = useMemo(() => {
    const values = data.map((d) => d.value);
    const spread = values.length ? Math.max(...values) - Math.min(...values) : 1;
    const lo = Math.min(...values, baseline ?? Infinity) - spread * 0.15;
    const hi = Math.max(...values, baseline ?? -Infinity) + spread * 0.15;
    const tickValues = niceTicks(lo, hi, 4);
    const yMin = Math.min(...tickValues);
    const yMax = Math.max(...tickValues);
    const toY = (value: number) => PAD.top + ((yMax - value) / (yMax - yMin || 1)) * plotH;
    const pts = data.map((d, i) => ({
      x: PAD.left + (i / Math.max(1, data.length - 1)) * plotW,
      y: toY(d.value),
      ...d,
    }));
    return { points: pts, ticks: tickValues.map((v) => ({ v, y: toY(v) })), min: yMin, max: yMax };
  }, [data, baseline, plotH, plotW]);

  if (!data.length) {
    return (
      <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-8 text-center text-[12px] text-[var(--muted)]">{emptyNote}</div>
    );
  }

  const line = smoothPath(points);
  const area = `${line} L${points[points.length - 1].x},${height - PAD.bottom} L${points[0].x},${height - PAD.bottom} Z`;
  const baselineY = baseline !== undefined ? PAD.top + ((max - baseline) / (max - min || 1)) * plotH : null;
  const last = points[points.length - 1];
  const active = hover ?? null;

  const onMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const index = Math.round(ratio * (data.length - 1));
    setHover(index);
  };

  return (
    <div className="relative" ref={ref}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full block"
        style={{ height }}
        role="img"
        aria-label={`Trend chart in ${unit}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.26" />
            <stop offset="70%" stopColor={color} stopOpacity="0.05" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${gradientId}-stroke`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity="0.55" />
            <stop offset="35%" stopColor={color} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
          <filter id={`${gradientId}-glow`} x="-20%" y="-30%" width="140%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {ticks.map((tick) => (
          <g key={tick.v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={tick.y} y2={tick.y} stroke="#e6ebee" strokeWidth="1" strokeDasharray={tick.v === 0 ? '0' : '2 4'} />
            <text x={PAD.left - 8} y={tick.y + 3.5} fontSize="9.5" fill="#9aa5af" textAnchor="end">
              {Number.isInteger(tick.v) ? tick.v : tick.v.toFixed(1)}
            </text>
          </g>
        ))}

        {baselineY !== null && (
          <g>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={baselineY}
              y2={baselineY}
              stroke="#a8540a"
              strokeWidth="1.4"
              strokeDasharray="6 6"
              opacity="0.85"
            />
            <text x={width - PAD.right} y={baselineY - 6} fontSize="9.5" fill="#a8540a" textAnchor="end" fontWeight="600">
              Baseline
            </text>
          </g>
        )}

        <path d={area} fill={`url(#${gradientId})`} className="fade-in" />
        <path d={line} fill="none" stroke={`url(#${gradientId}-stroke)`} strokeWidth="2.8" strokeLinecap="round" className="draw" />

        {points.map((point, index) =>
          index % Math.max(1, Math.ceil(points.length / 7)) === 0 || index === points.length - 1 ? (
            <text key={point.date} x={point.x} y={height - 7} fontSize="9.5" fill="#9aa5af" textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}>
              {formatDate(point.date)}
            </text>
          ) : null,
        )}

        <g>
          <circle cx={last.x} cy={last.y} r="12" fill={color} opacity="0.16" className="pulse-ring" />
          <circle cx={last.x} cy={last.y} r="5" fill={color} stroke="#fff" strokeWidth="2" />
          {anomalyLabel && (
            <text x={Math.min(last.x, width - 44)} y={Math.max(12, last.y - 14)} fontSize="10" fill={color} fontWeight="700" textAnchor="end">
              {anomalyLabel}
            </text>
          )}
        </g>

        {active !== null && points[active] && (
          <g>
            <line x1={points[active].x} x2={points[active].x} y1={PAD.top - 6} y2={height - PAD.bottom} stroke={color} strokeWidth="1" strokeDasharray="3 4" opacity="0.55" />
            <circle cx={points[active].x} cy={points[active].y} r="5.5" fill="#fff" stroke={color} strokeWidth="2.5" />
          </g>
        )}
      </svg>

      {active !== null && points[active] && (
        <div
          className="chart-tip"
          style={{
            left: `${(points[active].x / width) * 100}%`,
            top: `${(points[active].y / height) * 100}%`,
          }}
        >
          <strong>
            {points[active].value.toFixed(decimals)} {unit}
          </strong>
          <br />
          {formatDate(points[active].date, { day: '2-digit', month: 'short' })}
          {showAxis ? '' : ''}
        </div>
      )}
    </div>
  );
}

export function RainfallBars({ values, labels, height = 104, color = '#b8d5d1', highlight = '#0f766e' }: { values: number[]; labels: string[]; height?: number; color?: string; highlight?: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-2 sm:gap-3 w-full" style={{ height }}>
      {values.map((value, index) => {
        const isLast = index === values.length - 1;
        const h = Math.max(4, (value / max) * (height - 26));
        return (
          <div key={`${labels[index]}-${index}`} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
            <span className="text-[10.5px] font-semibold tabular" style={{ color: isLast ? highlight : 'var(--muted)' }}>
              {value.toFixed(1)}
            </span>
            <span
              className="w-full max-w-[32px] rounded-t-[6px] transition-all duration-500"
              style={{ height: h, background: isLast ? highlight : color, boxShadow: isLast ? '0 4px 12px rgba(15,118,110,.25)' : undefined }}
            />
            <span className="text-[10px] text-[var(--faint)]">{labels[index]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function DualChart({
  a,
  b,
  labels,
  colorA = '#0f766e',
  colorB = '#2b6cb0',
  labelA = 'Movement',
  labelB = 'Rainfall',
  height = 160,
}: {
  a: number[];
  b: number[];
  labels: string[];
  colorA?: string;
  colorB?: string;
  labelA?: string;
  labelB?: string;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 640;
  const plotW = width - 30;
  const plotH = height - 46;
  const maxA = Math.max(...a, 0.1);
  const minA = Math.min(...a, 0);
  const maxB = Math.max(...b, 0.1);
  const scale = (arr: number[], value: number, min: number, max: number) =>
    24 + plotH - ((value - min) / (max - min || 1)) * plotH;

  const ptsA = a.map((value, i) => ({ x: 14 + (i / Math.max(1, a.length - 1)) * plotW, y: scale(a, value, minA, maxA) }));
  const ptsB = b.map((value, i) => ({ x: 14 + (i / Math.max(1, b.length - 1)) * plotW, y: scale(b, value, 0, maxB) }));

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full block"
        style={{ height }}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
          setHover(Math.round(ratio * (a.length - 1)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="dual-a" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={colorA} stopOpacity="0.2" />
            <stop offset="100%" stopColor={colorA} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((r) => (
          <line key={r} x1="14" x2={width - 16} y1={24 + r * plotH} y2={24 + r * plotH} stroke="#e6ebee" strokeDasharray="2 4" />
        ))}
        <path d={`${smoothPath(ptsA)} L${ptsA[ptsA.length - 1]?.x},${24 + plotH} L14,${24 + plotH} Z`} fill="url(#dual-a)" />
        <path d={smoothPath(ptsA)} fill="none" stroke={colorA} strokeWidth="2.4" strokeLinecap="round" className="draw" />
        <path d={smoothPath(ptsB)} fill="none" stroke={colorB} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" opacity="0.85" />
        {hover !== null && (
          <g>
            <line x1={ptsA[hover].x} x2={ptsA[hover].x} y1={18} y2={24 + plotH} stroke="#11181f" strokeOpacity=".18" strokeDasharray="3 3" />
            <circle cx={ptsA[hover].x} cy={ptsA[hover].y} r="4.5" fill="#fff" stroke={colorA} strokeWidth="2.5" />
            <circle cx={ptsB[hover].x} cy={ptsB[hover].y} r="4" fill="#fff" stroke={colorB} strokeWidth="2.5" />
          </g>
        )}
        {labels.map((label, i) =>
          i % Math.max(1, Math.ceil(labels.length / 7)) === 0 || i === labels.length - 1 ? (
            <text key={`${label}-${i}`} x={ptsA[i]?.x ?? 0} y={height - 8} fontSize="9.5" fill="#9aa5af" textAnchor="middle">
              {label}
            </text>
          ) : null,
        )}
      </svg>
      <div className="absolute left-0 top-0 flex gap-3 text-[10.5px] text-[var(--muted)]">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-[3px] rounded" style={{ background: colorA }} /> {labelA}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-[3px] rounded" style={{ background: colorB }} /> {labelB}
        </span>
      </div>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(ptsA[hover].x / width) * 100}%`, top: `${(ptsA[hover].y / height) * 100}%` }}>
          <strong>{labels[hover]}</strong>
          <br />
          {labelA} {a[hover].toFixed(1)} · {labelB} {b[hover].toFixed(1)}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, color = '#0f766e', width = 90, height = 28 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (!values.length) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.map((value, i) => ({
    x: (i / Math.max(1, values.length - 1)) * width,
    y: 4 + (1 - (value - min) / (max - min || 1)) * (height - 8),
  }));
  const d = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width, height }} aria-hidden="true" className="shrink-0">
      <path d={`${d} L${width},${height} L0,${height} Z`} fill={color} opacity="0.08" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="2.4" fill={color} />
    </svg>
  );
}

export function Compass({ deg, kph, note }: { deg: number; kph: number; note: string }) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 96 96" className="w-[74px] h-[74px] shrink-0" role="img" aria-label={`Wind ${kph} km/h from ${deg} degrees`}>
        <defs>
          <radialGradient id="compass-face" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#f2f5f5" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="44" fill="url(#compass-face)" stroke="#dfe4e8" />
        <circle cx="48" cy="48" r="33" fill="none" stroke="#e6ebee" strokeDasharray="2 4" />
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i * 15 * Math.PI) / 180;
          const major = i % 6 === 0;
          const r1 = major ? 38 : 41;
          const r2 = 44;
          return (
            <line
              key={i}
              x1={48 + Math.sin(angle) * r1}
              y1={48 - Math.cos(angle) * r1}
              x2={48 + Math.sin(angle) * r2}
              y2={48 - Math.cos(angle) * r2}
              stroke={major ? '#9aa5af' : '#d5dce0'}
              strokeWidth={major ? 1.4 : 1}
            />
          );
        })}
        <text x="48" y="14" textAnchor="middle" fontSize="11" fontWeight="700" fill="#11181f">N</text>
        <text x="48" y="89" textAnchor="middle" fontSize="9.5" fill="#9aa5af">S</text>
        <text x="88" y="51" textAnchor="middle" fontSize="9.5" fill="#9aa5af">E</text>
        <text x="8" y="51" textAnchor="middle" fontSize="9.5" fill="#9aa5af">W</text>
        <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: '48px 48px' }}>
          <path d="M48 18 L53.5 48 L48 44 L42.5 48 Z" fill="#0f766e" />
          <path d="M48 78 L44 50 L48 53 L52 50 Z" fill="#cbd5da" />
          <circle cx="48" cy="48" r="4.5" fill="#11181f" />
        </g>
      </svg>
      <div>
        <p className="text-[17px] font-semibold">
          {kph} km/h {compassPoint(deg)}
        </p>
        <p className="text-[11px] text-[var(--muted)] mt-0.5 leading-snug">{note}</p>
      </div>
    </div>
  );
}

export function compassPoint(deg: number) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

export function FosScale({ value }: { value: number }) {
  const clamped = Math.min(1.8, Math.max(1.0, value));
  const pct = ((clamped - 1.0) / 0.8) * 100;
  const color = value < 1.25 ? '#a8540a' : value < 1.4 ? '#b7791f' : '#0f766e';
  return (
    <div>
      <div className="relative h-2 rounded-full overflow-hidden bg-[linear-gradient(90deg,#e8b44a_0%,#e8b44a_30%,#e2e7ea_40%,#e2e7ea_100%)]">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,transparent_30%,#0f766e22_40%,#0f766e33_100%)]" />
      </div>
      <div className="relative h-3">
        <span className="absolute -top-[13px] w-[3px] h-4 rounded-full" style={{ left: `${pct}%`, background: color, transform: 'translateX(-1px)' }} />
      </div>
      <div className="flex justify-between text-[10px] text-[var(--faint)] mt-2">
        <span>1.0 review</span>
        <span>1.4 tolerance</span>
        <span>1.8</span>
      </div>
    </div>
  );
}

export function Ring({ value, size = 88, color = '#0f766e', track = '#e6ebee', label }: { value: number; size?: number; color?: string; track?: string; label?: string }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  const filled = (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth="7" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`}
          style={{ transition: 'stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[19px] font-semibold leading-none tabular">{Math.round(value)}%</p>
          {label && <p className="text-[9px] uppercase tracking-wide text-[var(--faint)] mt-1">{label}</p>}
        </div>
      </div>
    </div>
  );
}

export function ZoneBars({ zones }: { zones: { zoneLabel?: string; label: string; displacement: number | null; level: string }[] }) {
  const max = Math.max(...zones.map((z) => z.displacement || 0), 0.1);
  const colorFor = (level: string) => (level === 'anomaly' ? '#a8540a' : level === 'watch' ? '#e8b44a' : '#0f766e');
  return (
    <div className="flex flex-col gap-2">
      {zones.map((zone) => (
        <div key={zone.label} className="flex items-center gap-3">
          <span className="w-14 shrink-0 text-[11px] text-[var(--muted)]">{zone.zoneLabel || zone.label}</span>
          <div className="flex-1 h-2 rounded-full bg-[#eef1f2] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${((zone.displacement || 0) / max) * 100}%`, background: colorFor(zone.level) }}
            />
          </div>
          <span className="w-14 text-right text-[11.5px] font-semibold tabular">{(zone.displacement || 0).toFixed(1)} mm</span>
        </div>
      ))}
    </div>
  );
}
