"use client";
import React from "react";
import { ArenaTower, ArenaUnit } from "@/types/telemetry";
interface ArenaBoardProps { towers: ArenaTower[]; units: ArenaUnit[]; tileProbabilities: number[][]; showHeatmap: boolean; showPullVectors: boolean; centerPullActive: boolean; }
export default function ArenaBoard({ towers, units, tileProbabilities, showHeatmap, showPullVectors, centerPullActive }: ArenaBoardProps) {
  return (
    <div className="relative mx-auto w-full max-w-[335px] select-none">
      {centerPullActive && (
        <div className="absolute left-1/2 top-2.5 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-emerald-400/70 bg-slate-950/95 px-3.5 py-1 text-[11px] font-semibold text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.5)]">
          ✦ 5.5-Tile Center-Pull Kiting Activated!
        </div>
      )}
      <div className="relative aspect-[18/32] w-full overflow-hidden rounded-lg border-2 border-slate-700/80 shadow-2xl" style={{ display: "grid", gridTemplateColumns: "repeat(18, minmax(0, 1fr))", gridTemplateRows: "repeat(32, minmax(0, 1fr))" }}>
        {Array.from({ length: 32 }).map((_, y) =>
          Array.from({ length: 18 }).map((__, x) => {
            const isRiver = y === 15 || y === 16;
            const isBridge = isRiver && ((x >= 2 && x <= 4) || (x >= 13 && x <= 15));
            const isChecker = (x + y) % 2 === 0;
            let bg = isChecker ? "bg-[#236b32]" : "bg-[#1e5c2b]";
            if (isBridge) bg = "bg-[#8c5828] border-y border-[#b87b3e]";
            else if (isRiver) bg = "bg-[#1d75bd]";
            const heatVal = showHeatmap && y >= 16 && tileProbabilities[y - 16] ? tileProbabilities[y - 16][x] ?? 0 : 0;
            return (
              <div key={`${x}-${y}`} className={`relative ${bg}`}>
                {heatVal > 0.04 && (
                  <div className="absolute inset-0 transition-opacity duration-150" style={{ backgroundColor: heatVal > 0.65 ? `rgba(249, 115, 22, ${Math.min(0.82, heatVal)})` : `rgba(234, 179, 8, ${Math.min(0.62, heatVal * 0.9)})` }} />
                )}
              </div>
            );
          })
        )}
        <div className="pointer-events-none absolute z-10 border border-dashed border-amber-300/90 bg-amber-300/10" style={{ left: `${(7 / 18) * 100}%`, top: `${(19 / 32) * 100}%`, width: `${(4 / 18) * 100}%`, height: `${(4 / 32) * 100}%` }}>
          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8px] font-bold tracking-wider text-amber-200 drop-shadow">KILL-ZONE</span>
        </div>
        {showPullVectors && (
          <svg viewBox="0 0 18 32" className="pointer-events-none absolute inset-0 z-10 h-full w-full">
            {units.map((u) => u.pulledTo ? (
              <g key={`vec-${u.id}`}>
                <line x1={u.x + 0.5} y1={u.y + 0.5} x2={u.pulledTo.x + 0.5} y2={u.pulledTo.y + 0.5} stroke="#38bdf8" strokeWidth="0.18" strokeDasharray="0.35 0.25" />
                <circle cx={u.pulledTo.x + 0.5} cy={u.pulledTo.y + 0.5} r="0.35" fill="#38bdf8" />
              </g>
            ) : null)}
          </svg>
        )}
        {towers.map((t) => {
          if (t.hp <= 0) return null;
          const isBlue = t.team === 0;
          const hpPct = Math.max(0, Math.min(100, (t.hp / t.maxHp) * 100));
          const sizePx = t.type === "king" ? 30 : 24;
          return (
            <div key={t.id} className="absolute z-20 -translate-x-1/2 -translate-y-1/2" style={{ left: `${((t.x + 0.5) / 18) * 100}%`, top: `${((t.y + 0.5) / 32) * 100}%` }}>
              <div className="mb-0.5 h-1 w-7 overflow-hidden rounded-full bg-slate-950/90 p-[0.5px]">
                <div className={`h-full rounded-full ${isBlue ? "bg-sky-400" : "bg-rose-500"}`} style={{ width: `${hpPct}%` }} />
              </div>
              <div style={{ width: sizePx, height: sizePx }} className={`flex items-center justify-center rounded border-2 text-[11px] font-bold text-white shadow-lg ${isBlue ? "border-sky-300 bg-blue-600/95" : "border-rose-300 bg-rose-600/95"}`}>
                {t.type === "king" ? "♛" : "♜"}
              </div>
            </div>
          );
        })}
        {units.map((u) => {
          const isBlue = u.team === 0;
          const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
          return (
            <div key={u.id} className="absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-150" style={{ left: `${((u.x + 0.5) / 18) * 100}%`, top: `${((u.y + 0.5) / 32) * 100}%` }}>
              <div className="mb-0.5 h-1 w-5 overflow-hidden rounded-full bg-slate-950/90">
                <div className={`h-full ${isBlue ? "bg-cyan-300" : "bg-rose-400"}`} style={{ width: `${hpPct}%` }} />
              </div>
              <div className={`flex items-center justify-center rounded-full border-2 font-bold text-white shadow-md ${u.isTank ? "h-6 w-6 text-[10px]" : "h-5 w-5 text-[9px]"} ${isBlue ? "border-cyan-200 bg-blue-500" : "border-rose-200 bg-rose-500"}`}>
                {u.name.slice(0, 2).toUpperCase()}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 border border-dashed border-amber-300 bg-amber-300/20" />Kill-Zone (x=7..10, y=19..22)</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-orange-500/80" />Policy Tile Probabilities</span>
      </div>
    </div>
  );
}
