import { useMemo, useRef, useState } from 'react';
import type { Signal } from '../lib/api';

const TILE = 256;
const MAX_LAT = 85.0511;

const LEVEL_COLOR: Record<string, string> = {
  anomaly: '#a8540a',
  watch: '#b7791f',
  normal: '#0f766e',
  unknown: '#5b6b76',
};

type Props = {
  latitude: number;
  longitude: number;
  /** Half-width of the mine footprint in kilometres. */
  extentKm?: number;
  boundary: number[][];
  signals: Signal[];
  selected?: string | null;
  onZone?: (code: string) => void;
  height?: number;
};

const clampLat = (lat: number) => Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));

const worldX = (lng: number, z: number) => ((lng + 180) / 360) * TILE * 2 ** z;

const worldY = (lat: number, z: number) => {
  const sin = Math.sin((clampLat(lat) * Math.PI) / 180);
  return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * TILE * 2 ** z;
};

/**
 * A real, geographic map built from OpenStreetMap raster tiles. The mine
 * boundary and monitoring zones are projected from the same normalised
 * footprint the schematic uses, so the spatial context is honest: the ground
 * under the overlays is the actual location, not a drawing.
 */
export default function OsmMap({
  latitude,
  longitude,
  extentKm = 0.9,
  boundary,
  signals,
  selected,
  onZone,
  height = 480,
}: Props) {
  const W = 960;
  const H = height;
  const [zoomOffset, setZoomOffset] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const baseZoom = useMemo(() => {
    const metersPerPixel = (2 * extentKm * 1000) / (W * 0.55);
    const raw = Math.log2((156543.03392 * Math.cos((latitude * Math.PI) / 180)) / metersPerPixel);
    return Math.max(11, Math.min(17, Math.round(raw)));
  }, [extentKm, latitude]);

  const z = Math.max(3, Math.min(18, baseZoom + zoomOffset));
  const centerX = worldX(longitude, z);
  const centerY = worldY(latitude, z);
  const left = centerX - W / 2 + pan.x;
  const top = centerY - H / 2 + pan.y;
  const count = 2 ** z;

  const tiles: { key: string; href: string; x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + W) / TILE); tx += 1) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + H) / TILE); ty += 1) {
      if (ty < 0 || ty >= count) continue;
      const wrappedX = ((tx % count) + count) % count;
      tiles.push({
        key: `${z}/${tx}/${ty}`,
        href: `https://tile.openstreetmap.org/${z}/${wrappedX}/${ty}.png`,
        x: tx * TILE - left,
        y: ty * TILE - top,
      });
    }
  }

  const latSpan = (2 * extentKm) / 111.32;
  const lngSpan = (2 * extentKm) / (111.32 * Math.cos((latitude * Math.PI) / 180));
  const geo = (x: number, y: number): [number, number] => [
    longitude + (x - 0.5) * lngSpan,
    latitude + (0.5 - y) * latSpan,
  ];
  const project = (x: number, y: number) => {
    const [pLat, pLng] = geo(x, y);
    return [worldX(pLng, z) - left, worldY(pLat, z) - top] as const;
  };

  const polygon = (points: number[][]) =>
    points
      .map(([x, y], index) => {
        const [px, py] = project(x, y);
        return `${index === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  const applyDelta = (dx: number, dy: number) => {
    if (!drag.current) return;
    setPan({ x: drag.current.px + dx, y: drag.current.py + dy });
  };

  return (
    <div className="relative select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full block cursor-grab active:cursor-grabbing touch-none"
        role="img"
        aria-label={`Geographic map of the mine near ${latitude.toFixed(3)}, ${longitude.toFixed(3)} from OpenStreetMap, with monitoring zones and boundary overlaid.`}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const scale = W / event.currentTarget.getBoundingClientRect().width;
          applyDelta((event.clientX - drag.current.x) * scale, (event.clientY - drag.current.y) * scale);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <rect width={W} height={H} fill="#e8ede9" />
        {tiles.map((tile) => (
          <image key={tile.key} href={tile.href} x={tile.x} y={tile.y} width={TILE} height={TILE} />
        ))}

        <path d={polygon(boundary)} fill="#0f766e" fillOpacity="0.14" stroke="#0f766e" strokeWidth="3" strokeDasharray="12 8" />

        {signals.map((signal) => {
          const color = LEVEL_COLOR[signal.level] || LEVEL_COLOR.unknown;
          const isSelected = selected === signal.code;
          return (
            <g
              key={signal.code}
              onClick={() => onZone?.(signal.code)}
              style={{ cursor: onZone ? 'pointer' : 'default' }}
            >
              <title>{`${signal.zoneLabel || signal.label} — ${signal.displacement.toFixed(1)} mm, FoS ${signal.fos}`}</title>
              <path
                d={polygon(signal.shape)}
                fill={color}
                fillOpacity={isSelected ? 0.3 : 0.16}
                stroke={color}
                strokeWidth={isSelected ? 4 : 2.4}
              />
              {(() => {
                const [cx, cy] = project(signal.x, signal.y);
                return (
                  <g>
                    <circle cx={cx} cy={cy} r={isSelected ? 13 : 10} fill={color} stroke="#fff" strokeWidth="3" />
                    <g transform={`translate(${cx + 16}, ${cy - 8})`}>
                      <rect x="0" y="0" width="124" height="30" rx="10" fill="#ffffff" fillOpacity="0.94" stroke={color} strokeOpacity="0.4" />
                      <text x="10" y="20" fontSize="17" fontWeight="700" fill="#11181f">
                        {signal.zoneLabel || signal.label}
                      </text>
                    </g>
                  </g>
                );
              })()}
            </g>
          );
        })}
      </svg>

      <div className="absolute top-3 right-3 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => {
            setZoomOffset((value) => Math.min(3, value + 1));
            setPan({ x: 0, y: 0 });
          }}
          className="w-9 h-9 rounded-full bg-white text-[18px] font-semibold text-[var(--ink)] grid place-items-center shadow"
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => {
            setZoomOffset((value) => Math.max(-3, value - 1));
            setPan({ x: 0, y: 0 });
          }}
          className="w-9 h-9 rounded-full bg-white text-[18px] font-semibold text-[var(--ink)] grid place-items-center shadow"
          aria-label="Zoom out"
        >
          −
        </button>
      </div>

      <p className="absolute bottom-1.5 right-2 text-[10px] text-[#33414c] bg-white/85 rounded px-1.5 py-0.5">
        Base map ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          OpenStreetMap
        </a>{' '}
        contributors
      </p>
    </div>
  );
}
