import React, { useMemo } from 'react';
import { RadarDynamicSnapshot } from '../types/game';

interface RadarMapProps {
  roadOutline: Array<{ x: number; z: number }>;
  radar: RadarDynamicSnapshot;
  district: string;
}

const MIN_X = -170;
const MAX_X = 630;
const MIN_Z = -540;
const MAX_Z = 470;
const VIEW_SIZE = 120;
const PAD = 10;

function projectPoint(x: number, z: number): { cx: number; cy: number } {
  const span = Math.max(MAX_X - MIN_X, MAX_Z - MIN_Z);
  const scale = (VIEW_SIZE - PAD * 2) / span;
  const offsetX = PAD + ((span - (MAX_X - MIN_X)) * scale) * 0.5;
  const offsetY = PAD + ((span - (MAX_Z - MIN_Z)) * scale) * 0.5;
  return {
    cx: Number((offsetX + (x - MIN_X) * scale).toFixed(1)),
    cy: Number((offsetY + (z - MIN_Z) * scale).toFixed(1)),
  };
}

const POI_COLORS: Record<'fuel' | 'food' | 'wash' | 'police' | 'garage' | 'momo', string> = {
  fuel: '#f97316',
  food: '#ef4444',
  wash: '#0ea5e9',
  police: '#3b82f6',
  garage: '#10b981',
  momo: '#facc15',
};

export const RadarMap: React.FC<RadarMapProps> = ({ roadOutline, radar, district }) => {
  const roadPointsAttr = useMemo(() => {
    if (roadOutline.length === 0) return '';
    return roadOutline
      .map((pt) => {
        const p = projectPoint(pt.x, pt.z);
        return `${p.cx},${p.cy}`;
      })
      .join(' ');
  }, [roadOutline]);

  const playerPt = projectPoint(radar.player.x, radar.player.z);
  const playerDeg = -((radar.player.yaw * 180) / Math.PI);
  const targetPt = radar.target ? projectPoint(radar.target.x, radar.target.z) : null;

  const targetColor =
    radar.target?.kind === 'dropoff'
      ? '#facc15'
      : radar.target?.kind === 'parcel'
        ? '#c084fc'
        : radar.target?.kind === 'chrono'
          ? '#f97316'
          : radar.target?.kind === 'garage'
            ? '#10b981'
            : '#22c55e';

  return (
    <div className="pointer-events-none fixed left-3 top-14 z-10 hidden sm:flex flex-col rounded-xl border border-zinc-800/90 bg-zinc-950/90 p-2 shadow-xl">
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5 text-[10px] font-semibold tracking-wide text-zinc-300">
        <span className="text-amber-400">GPS DOUALA</span>
        <span className="truncate max-w-[78px] text-zinc-400">{district}</span>
      </div>

      <svg
        width={120}
        height={120}
        viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
        className="rounded-lg bg-zinc-900/90 border border-zinc-800/80"
        aria-label="Carte GPS de Douala"
      >
        {/* Wouri River Zone hint */}
        <rect x={8} y={84} width={62} height={24} rx={4} fill="#0c4a6e" opacity={0.45} />

        {/* Road Loop */}
        {roadPointsAttr && (
          <polygon
            points={roadPointsAttr}
            fill="none"
            stroke="#52525b"
            strokeWidth={3.2}
            strokeLinejoin="round"
          />
        )}

        {/* POIs */}
        {radar.pois.map((poi, idx) => {
          const pt = projectPoint(poi.x, poi.z);
          return (
            <circle
              key={`${poi.kind}-${idx}`}
              cx={pt.cx}
              cy={pt.cy}
              r={2.2}
              fill={POI_COLORS[poi.kind]}
            />
          );
        })}

        {/* Nearby Traffic Dots */}
        {radar.traffic.map((tv, idx) => {
          const pt = projectPoint(tv.x, tv.z);
          return <circle key={idx} cx={pt.cx} cy={pt.cy} r={1.2} fill="#a1a1aa" opacity={0.75} />;
        })}

        {/* Active Objective Marker */}
        {targetPt && (
          <g transform={`translate(${targetPt.cx}, ${targetPt.cy})`}>
            <circle r={4.4} fill="none" stroke={targetColor} strokeWidth={1.3} opacity={0.85} />
            <circle r={2.3} fill={targetColor} />
          </g>
        )}

        {/* Player Directional Arrow */}
        <g transform={`translate(${playerPt.cx}, ${playerPt.cy}) rotate(${playerDeg})`}>
          <polygon
            points="0,-4.8 3.6,3.8 0,1.8 -3.6,3.8"
            fill="#f59e0b"
            stroke="#ffffff"
            strokeWidth={0.8}
          />
        </g>
      </svg>

      <div className="mt-1 grid grid-cols-3 gap-x-1.5 gap-y-0.5 px-0.5 text-[9px] text-zinc-400">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
          Essence
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
          Braise
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          Laverie
        </span>
      </div>
    </div>
  );
};
