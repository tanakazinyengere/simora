import { useId } from 'react';
import type { Signal } from '../lib/api';

type Props = {
  signals: Signal[];
  boundary: number[][];
  variant?: 'preview' | 'map' | 'detail';
  layer?: 'Movement' | 'Rainfall' | 'Environment';
  selected?: string | null;
  onZone?: (code: string) => void;
  windDeg?: number;
  showWind?: boolean;
};

const LEVEL_COLOR: Record<string, string> = {
  anomaly: '#a8540a',
  watch: '#b7791f',
  normal: '#0f766e',
  unknown: '#5b6b76',
};

/**
 * A schematic, deliberately non-geographic site layout. It is a diagram of the
 * monitored zones and observation pins, drawn with layered terrain shading,
 * bench contours, haul road, water body and a coordinate frame — not a map and
 * not an inferred satellite image.
 */
export default function SiteMap({
  signals,
  boundary,
  variant = 'preview',
  layer = 'Movement',
  selected,
  onZone,
  windDeg = 315,
  showWind = false,
}: Props) {
  const uid = useId().replace(/[:]/g, '');
  const W = 640;
  const H = variant === 'map' ? 440 : variant === 'detail' ? 300 : 260;
  const box = { x: 54, y: 34, w: W - 108, h: H - 88 };
  const mapX = (x: number) => box.x + x * box.w;
  const mapY = (y: number) => box.y + y * box.h;

  const pitCx = mapX(0.44);
  const pitCy = mapY(0.45);
  const pitRx = box.w * 0.21;
  const pitRy = box.h * 0.2;

  const polygon = (points: number[][]) =>
    points
      .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`)
      .join(' ') + ' Z';

  const boundaryPath = polygon(boundary);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full block"
      role="img"
      aria-label="Schematic mine layout showing monitored zones, haul road, water body and observation pins. Not a geographic map."
    >
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" x2="0.3" y1="0" y2="1">
          <stop offset="0%" stopColor="#eef4ee" />
          <stop offset="55%" stopColor="#e4ece4" />
          <stop offset="100%" stopColor="#d6e2d6" />
        </linearGradient>
        <linearGradient id={`tailings-${uid}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#e3dccb" />
          <stop offset="100%" stopColor="#cfc6b2" />
        </linearGradient>
        <radialGradient id={`pit-${uid}`} cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#e9d3ab" />
          <stop offset="46%" stopColor="#dcc094" />
          <stop offset="82%" stopColor="#c9a878" />
          <stop offset="100%" stopColor="#b8935f" />
        </radialGradient>
        <linearGradient id={`water-${uid}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#cfe6f3" />
          <stop offset="100%" stopColor="#9dc4dd" />
        </linearGradient>
        <linearGradient id={`road-${uid}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#f6f3ec" />
          <stop offset="100%" stopColor="#eae6dc" />
        </linearGradient>
        <radialGradient id={`light-${uid}`} cx="26%" cy="14%" r="82%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`veg-${uid}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#c3d9bd" stopOpacity=".85" />
          <stop offset="100%" stopColor="#a9c7a4" stopOpacity=".6" />
        </linearGradient>
        <pattern id={`stipple-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.4" cy="1.4" r="0.8" fill="#7f9c7b" opacity="0.32" />
        </pattern>
        <filter id={`soft-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={`shadow-${uid}`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#3d4a33" floodOpacity="0.22" />
        </filter>
      </defs>

      {/* terrain base */}
      <rect width={W} height={H} fill={`url(#sky-${uid})`} />
      <rect width={W} height={H} fill={`url(#light-${uid})`} />

      {/* graticule */}
      <g stroke="#9fb0a6" strokeWidth="0.6" opacity="0.33">
        {[0.2, 0.4, 0.6, 0.8].map((f) => (
          <line key={`v${f}`} x1={W * f} x2={W * f} y1="12" y2={H - 22} />
        ))}
        {[0.2, 0.4, 0.6, 0.8].map((f) => (
          <line key={`h${f}`} x1="20" x2={W - 20} y1={H * f} y2={H * f} />
        ))}
      </g>

      {/* vegetation masses */}
      <path
        d={`M0 ${H * 0.62} C ${W * 0.12} ${H * 0.55}, ${W * 0.2} ${H * 0.68}, ${W * 0.32} ${H * 0.62} C ${W * 0.46} ${H * 0.55}, ${W * 0.52} ${H * 0.7}, ${W * 0.66} ${H * 0.64} C ${W * 0.8} ${H * 0.58}, ${W * 0.9} ${H * 0.7}, ${W} ${H * 0.63} L${W} ${H} L0 ${H} Z`}
        fill={`url(#veg-${uid})`}
      />
      <path
        d={`M0 ${H * 0.62} C ${W * 0.12} ${H * 0.55}, ${W * 0.2} ${H * 0.68}, ${W * 0.32} ${H * 0.62} C ${W * 0.46} ${H * 0.55}, ${W * 0.52} ${H * 0.7}, ${W * 0.66} ${H * 0.64} C ${W * 0.8} ${H * 0.58}, ${W * 0.9} ${H * 0.7}, ${W} ${H * 0.63} L${W} ${H} L0 ${H} Z`}
        fill={`url(#stipple-${uid})`}
      />

      {/* ridge shading */}
      <path
        d={`M-10 ${H * 0.31} C ${W * 0.18} ${H * 0.2}, ${W * 0.3} ${H * 0.42}, ${W * 0.46} ${H * 0.33} C ${W * 0.6} ${H * 0.25}, ${W * 0.78} ${H * 0.36}, ${W + 10} ${H * 0.27} L${W + 10} ${H * 0.55} L-10 ${H * 0.55} Z`}
        fill="#c8d9c4"
        opacity="0.55"
        filter={`url(#soft-${uid})`}
      />

      {/* contour rings */}
      <g fill="none" stroke="#ffffff" strokeLinecap="round" opacity="0.9">
        {[1.5, 1.32, 1.14, 0.96, 0.78].map((scale, index) => (
          <ellipse
            key={scale}
            cx={pitCx}
            cy={pitCy}
            rx={pitRx * scale}
            ry={pitRy * scale}
            strokeWidth={index === 0 ? 1.5 : 1.1}
            strokeOpacity={0.55 + index * 0.07}
          />
        ))}
      </g>
      <g fill="none" stroke="#a8bba6" strokeWidth="0.9" strokeDasharray="1 5" opacity="0.8">
        {[1.85, 2.1, 2.35].map((scale) => (
          <ellipse key={scale} cx={pitCx} cy={pitCy + 4} rx={pitRx * scale} ry={pitRy * scale} />
        ))}
      </g>

      {/* waste / tailings dune */}
      <ellipse cx={mapX(0.79)} cy={mapY(0.32)} rx={box.w * 0.1} ry={box.h * 0.09} fill={`url(#tailings-${uid})`} filter={`url(#shadow-${uid})`} />
      <ellipse cx={mapX(0.79)} cy={mapY(0.32)} rx={box.w * 0.07} ry={box.h * 0.055} fill="none" stroke="#b8ac93" strokeWidth="1" strokeDasharray="3 3" opacity="0.8" />
      <text x={mapX(0.79)} y={mapY(0.32) + 3} fontSize="9" textAnchor="middle" fill="#7d715c">
        Dump
      </text>

      {/* pit bowl */}
      <ellipse cx={pitCx + 3} cy={pitCy + 7} rx={pitRx} ry={pitRy} fill="#7d8a5f" opacity="0.22" filter={`url(#soft-${uid})`} />
      <ellipse cx={pitCx} cy={pitCy} rx={pitRx} ry={pitRy} fill={`url(#pit-${uid})`} stroke="#8f6d38" strokeWidth="1.8" filter={`url(#shadow-${uid})`} />
      {[0.82, 0.64, 0.46, 0.28].map((scale, index) => (
        <g key={scale}>
          <ellipse
            cx={pitCx}
            cy={pitCy + index * 1.5}
            rx={pitRx * scale}
            ry={pitRy * scale}
            fill="none"
            stroke="#7a5a2e"
            strokeOpacity={0.42 - index * 0.06}
            strokeWidth="1.6"
            strokeDasharray={`${7 - index} ${4 + index}`}
          />
          <path
            d={`M${pitCx - pitRx * scale * 0.72} ${pitCy + pitRy * scale * 0.2} Q ${pitCx} ${pitCy + pitRy * scale * 0.62} ${pitCx + pitRx * scale * 0.7} ${pitCy + pitRy * scale * 0.18}`}
            fill="none"
            stroke="#000"
            strokeOpacity="0.06"
            strokeWidth="4"
          />
        </g>
      ))}
      <ellipse
        cx={pitCx - pitRx * 0.3}
        cy={pitCy - pitRy * 0.32}
        rx={pitRx * 0.52}
        ry={pitRy * 0.38}
        fill="#ffffff"
        opacity="0.13"
        filter={`url(#soft-${uid})`}
      />
      <ellipse cx={pitCx} cy={pitCy} rx={pitRx * 0.16} ry={pitRy * 0.13} fill="#8f7040" opacity="0.5" />

      {/* sump water */}
      <g>
        <ellipse cx={mapX(0.42)} cy={mapY(0.73)} rx={box.w * 0.1} ry={box.h * 0.07} fill={`url(#water-${uid})`} stroke="#6f9dbb" strokeWidth="1.3" />
        <path
          d={`M${mapX(0.34)} ${mapY(0.72)} Q ${mapX(0.4)} ${mapY(0.69)} ${mapX(0.47)} ${mapY(0.72)}`}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.75"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx={mapX(0.39)} cy={mapY(0.71)} rx={box.w * 0.026} ry={box.h * 0.02} fill="#ffffff" opacity="0.22" />
        <text x={mapX(0.42)} y={mapY(0.78)} fontSize="8.5" textAnchor="middle" fill="#3f6f8c">
          Sump
        </text>
      </g>

      {/* roads */}
      <g>
        <path
          d={`M${box.x - 20} ${mapY(0.87)} C ${mapX(0.2)} ${mapY(0.82)}, ${mapX(0.34)} ${mapY(0.93)}, ${mapX(0.5)} ${mapY(0.86)} C ${mapX(0.68)} ${mapY(0.79)}, ${mapX(0.82)} ${mapY(0.9)}, ${W - box.x + 26} ${mapY(0.83)}`}
          fill="none"
          stroke={`url(#road-${uid})`}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d={`M${box.x - 20} ${mapY(0.87)} C ${mapX(0.2)} ${mapY(0.82)}, ${mapX(0.34)} ${mapY(0.93)}, ${mapX(0.5)} ${mapY(0.86)} C ${mapX(0.68)} ${mapY(0.79)}, ${mapX(0.82)} ${mapY(0.9)}, ${W - box.x + 26} ${mapY(0.83)}`}
          fill="none"
          stroke="#8a94a0"
          strokeWidth="1.3"
          strokeDasharray="8 6"
        />
        <text x={box.x + 8} y={mapY(0.87) - 9} fontSize="8" fill="#7a8590" letterSpacing="0.08em">
          HAUL ROAD
        </text>
      </g>

      {/* boundary */}
      <path d={boundaryPath} fill="none" stroke="#0f766e" strokeWidth="2" strokeDasharray="9 6" opacity="0.85" />
      <path d={boundaryPath} fill="#0f766e" fillOpacity="0.03" />
      {boundary.map(([x, y], index) => (
        <g key={index}>
          <line x1={mapX(x) - 6} x2={mapX(x) + 6} y1={mapY(y)} y2={mapY(y)} stroke="#0f766e" strokeWidth="1.6" />
          <line x1={mapX(x)} x2={mapX(x)} y1={mapY(y) - 6} y2={mapY(y) + 6} stroke="#0f766e" strokeWidth="1.6" />
        </g>
      ))}
      <rect
        x={box.x + 8}
        y={box.y + 4}
        width="96"
        height="17"
        rx="8"
        fill="#ffffff"
        fillOpacity="0.82"
        stroke="#0f766e"
        strokeOpacity="0.25"
      />
      <text x={box.x + 16} y={box.y + 16} fontSize="8.5" fill="#0f766e" letterSpacing="0.06em">
        ML BOUNDARY
      </text>

      {/* zones */}
      {signals.map((signal) => {
        const isSelected = selected === signal.code;
        const color = LEVEL_COLOR[signal.level] || LEVEL_COLOR.unknown;
        const cx = mapX(signal.x);
        const cy = mapY(signal.y);
        const hot = layer === 'Movement' ? signal.level !== 'normal' : layer === 'Rainfall' ? signal.rainfall > 0.5 : signal.level === 'normal';
        return (
          <g
            key={signal.code}
            onClick={() => onZone?.(signal.code)}
            style={{ cursor: onZone ? 'pointer' : 'default' }}
            opacity={hot || isSelected ? 1 : 0.62}
          >
            <title>{`${signal.zoneLabel || signal.label} — ${signal.label}: ${signal.displacement.toFixed(1)}mm displacement, FoS ${signal.fos}`}</title>
            <path
              d={polygon(signal.shape)}
              fill={color}
              fillOpacity={isSelected ? 0.16 : hot ? 0.1 : 0.05}
              stroke={color}
              strokeWidth={isSelected ? 2.4 : 1.3}
              strokeOpacity={isSelected ? 1 : 0.65}
              strokeDasharray={isSelected ? '0' : '5 4'}
            />
            <circle cx={cx} cy={cy} r={isSelected ? 19 : 15} fill={color} opacity="0.16" className={hot || isSelected ? 'pulse-ring' : ''} />
            <circle cx={cx} cy={cy} r={isSelected ? 7 : 6} fill={color} stroke="#fff" strokeWidth="2.2" />
            <g transform={`translate(${cx + 12}, ${cy + 4})`}>
              <rect x="0" y="-12" width={56} height="17" rx="8" fill="#ffffff" fillOpacity="0.9" stroke={color} strokeOpacity="0.25" />
              <text x="7" y="0.5" fontSize="9.5" fontWeight="700" fill="#11181f">
                {signal.zoneLabel || signal.label}
              </text>
            </g>
            <text x={cx + 13} y={cy + 19} fontSize="8.5" fill="#46525c">
              {signal.label}
            </text>
          </g>
        );
      })}

      {/* wind */}
      {showWind && (
        <g transform={`translate(${W - 62}, ${H - 92})`} opacity="0.9">
          <circle r="19" fill="#ffffff" fillOpacity="0.85" stroke="#cbd5da" />
          <g transform={`rotate(${windDeg})`}>
            <path d="M0 -13 L4 4 L0 2 L-4 4 Z" fill="#0f766e" />
          </g>
          <text y="31" textAnchor="middle" fontSize="8" fill="#66727e">
            WIND
          </text>
        </g>
      )}

      {/* north arrow + scale */}
      <g transform={`translate(${W - 34}, 44)`}>
        <path d="M0 14 L-5 2 L0 5 L5 2 Z" fill="#33414c" />
        <text y="26" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#33414c">
          N
        </text>
      </g>
      <g transform={`translate(${box.x}, ${H - 34})`}>
        <line x1="0" x2="64" y1="0" y2="0" stroke="#5b6b76" strokeWidth="1.6" />
        <line x1="0" x2="0" y1="-4" y2="4" stroke="#5b6b76" strokeWidth="1.6" />
        <line x1="32" x2="32" y1="-3" y2="3" stroke="#5b6b76" strokeWidth="1.2" />
        <line x1="64" x2="64" y1="-4" y2="4" stroke="#5b6b76" strokeWidth="1.6" />
        <text x="0" y="13" fontSize="8" fill="#5b6b76">0</text>
        <text x="54" y="13" fontSize="8" fill="#5b6b76">500 m</text>
      </g>
      <text x={W - box.x} y={H - 34} fontSize="8" fill="#6b7780" textAnchor="end">
        Schematic layout • not a geographic map
      </text>

      {variant === 'detail' && selected && (
        <g>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" rx="18" />
        </g>
      )}
    </svg>
  );
}
