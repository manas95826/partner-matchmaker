"use client";

import { motion } from "motion/react";
import { CITY_COORDS, type Candidate } from "./types";

/** Stylised constellation map of the bench: cities as nodes, matches as glowing points. */
const W = 340;
const H = 300;
const LON0 = -11;
const LON1 = 28;
const LAT0 = 37;
const LAT1 = 62;

// Simple equirectangular projection with latitude stretch for a pleasant aspect.
function project(lat: number, lon: number): [number, number] {
  const x = ((lon - LON0) / (LON1 - LON0)) * (W - 40) + 20;
  const y = H - (((lat - LAT0) / (LAT1 - LAT0)) * (H - 40) + 20);
  return [x, y];
}

function kmToPx(km: number) {
  // ~ 111 km per degree latitude
  return (km / 111) * ((H - 40) / (LAT1 - LAT0));
}

export function BenchMap({
  results,
  city,
  radiusKm,
  selectedId,
  onSelect,
}: {
  results: Candidate[];
  city: string;
  radiusKm: number;
  selectedId?: number;
  onSelect: (c: Candidate) => void;
}) {
  const center = city ? CITY_COORDS[city] : undefined;
  const [cx, cy] = center ? project(center[0], center[1]) : [0, 0];

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-4">
        <h3 className="text-[15px] font-semibold">Where they are</h3>
        <span className="font-mono text-[11px] text-ink-3">geo_radius · gauss_decay</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Map of matching consultants">
        <defs>
          <radialGradient id="ring" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#DC244C" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#DC244C" stopOpacity="0.02" />
          </radialGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* graticule */}
        {Array.from({ length: 6 }).map((_, i) => {
          const lat = LAT0 + ((LAT1 - LAT0) / 5) * i;
          const [, y] = project(lat, 0);
          return <line key={`la${i}`} x1={0} x2={W} y1={y} y2={y} stroke="#1a2030" strokeDasharray="2 6" />;
        })}
        {Array.from({ length: 8 }).map((_, i) => {
          const lon = LON0 + ((LON1 - LON0) / 7) * i;
          const [x] = project(LAT0, lon);
          return <line key={`lo${i}`} y1={0} y2={H} x1={x} x2={x} stroke="#1a2030" strokeDasharray="2 6" />;
        })}

        {center && radiusKm > 0 && (
          <motion.circle
            cx={cx}
            cy={cy}
            fill="url(#ring)"
            stroke="#DC244C"
            strokeOpacity={0.5}
            strokeDasharray="4 4"
            initial={{ r: 0 }}
            animate={{ r: kmToPx(radiusKm) }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          />
        )}

        {/* city nodes */}
        {Object.entries(CITY_COORDS).map(([name, [lat, lon]]) => {
          const [x, y] = project(lat, lon);
          const active = name === city;
          return (
            <g key={name}>
              <circle cx={x} cy={y} r={active ? 3.5 : 2} fill={active ? "#DC244C" : "#4E5366"} />
              <text x={x + 5} y={y - 5} fill={active ? "#F0F3FA" : "#656B7F"} fontSize={active ? 11 : 9.5} fontWeight={active ? 600 : 400}>
                {name}
              </text>
            </g>
          );
        })}

        {/* connections from engagement city */}
        {center &&
          results.map((r) => {
            const [x, y] = project(r.location.lat, r.location.lon);
            return (
              <motion.line
                key={`l${r.id}`}
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="#6047FF"
                strokeOpacity={selectedId === r.id ? 0.8 : 0.22}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6 }}
              />
            );
          })}

        {/* candidate dots */}
        {results.map((r, i) => {
          const [x, y] = project(r.location.lat, r.location.lon);
          const sel = selectedId === r.id;
          return (
            <motion.g
              key={r.id}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 + i * 0.05, type: "spring", stiffness: 300, damping: 18 }}
              style={{ transformOrigin: `${x}px ${y}px`, cursor: "pointer" }}
              onClick={() => onSelect(r)}
            >
              <circle cx={x} cy={y} r={sel ? 11 : 8} fill="#DC244C" fillOpacity={0.2} />
              <circle cx={x} cy={y} r={sel ? 6.5 : 5.5} fill={i === 0 ? "#FF8792" : "#DC244C"} filter="url(#glow)" />
              <text x={x} y={y + 3} textAnchor="middle" fontSize={7.5} fill="#0b0f19" fontWeight={700} pointerEvents="none">
                {i + 1}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
