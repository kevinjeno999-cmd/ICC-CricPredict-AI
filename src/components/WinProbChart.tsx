import { useState } from "react";
import type { WinProbPoint } from "../types/cricket";

interface WinProbChartProps {
  points: WinProbPoint[];
  teamA: string;
  teamB: string;
}

export function WinProbChart({ points, teamA, teamB }: WinProbChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!points.length) return null;

  const width = 560;
  const height = 148;
  const padLeft = 34;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + ((100 - pt.teamAProb) / 100) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const midY = padTop + plotH / 2;
  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords.find((c) => c.isCurrent) || coords[coords.length - 1];

  return (
    <div className="rounded-xl border border-white/10 bg-[#07090f] p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-300">
          Win Probability Trajectory ({teamA} %)
        </span>
        <span className="font-mono tabular-nums text-slate-300">
          {activePoint.label}:{" "}
          <span className="text-emerald-400 font-semibold">
            {teamA} {activePoint.teamAProb}%
          </span>{" "}
          <span className="text-slate-500">/</span>{" "}
          <span className="text-cyan-400 font-semibold">
            {teamB} {activePoint.teamBProb}%
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Win probability trajectory chart for ${teamA} versus ${teamB}`}
      >
        <defs>
          <linearGradient id="winProbGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {[100, 50, 0].map((val) => {
          const y = padTop + ((100 - val) / 100) * plotH;
          return (
            <g key={val}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={val === 50 ? "rgba(148,163,184,0.3)" : "rgba(255,255,255,0.06)"}
                strokeDasharray={val === 50 ? "4 4" : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {val}%
              </text>
            </g>
          );
        })}

        {/* 50% parity highlight */}
        <line
          x1={padLeft}
          y1={midY}
          x2={width - padRight}
          y2={midY}
          stroke="rgba(255,255,255,0.14)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />

        {/* Area & curve */}
        <path d={areaPath} fill="url(#winProbGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Points & X-axis labels */}
        {coords.map((c, idx) => {
          const isFocus = c.isCurrent || hoveredIdx === idx;
          return (
            <g
              key={`${c.over}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={c.x} cy={c.y} r={10} fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={isFocus ? 4.5 : 3}
                fill={c.isCurrent ? "#22d3ee" : "#10b981"}
                stroke="#05060b"
                strokeWidth="1.5"
              />
              {(idx === 0 || idx === coords.length - 1 || idx % 2 === 0) && (
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {c.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
