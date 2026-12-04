"use client";
import React, { useState } from "react";
const SERIES = {
  winRate: { label: "Win Rate (%)", agent: [9.4, 24, 41, 55, 67, 74, 78.6], sparse: [9.4, 16, 23, 29, 34, 36.8, 38.2], bridgeSpam: [24, 24, 24, 24, 24, 24, 24], random: [9.4, 9.4, 9.4, 9.4, 9.4, 9.4, 9.4] },
  centerPull: { label: "Center-Pull Rate (%)", agent: [4, 28, 52, 71, 82, 89, 92.4], sparse: [4, 7, 11, 14, 17, 18, 19.5], bridgeSpam: [6, 6, 6, 6, 6, 6, 6], random: [3, 3, 3, 3, 3, 3, 3] },
};
export default function AblationChart() {
  const [metric, setMetric] = useState<"winRate" | "centerPull">("winRate");
  const data = SERIES[metric];
  const toPts = (arr: number[]) => arr.map((v, i) => `${28 + (i / (arr.length - 1)) * 270},${112 - (v / 100) * 95}`).join(" ");
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-[11px] font-bold tracking-wider text-slate-200 uppercase">TRAINING RIGOR & ABLATIONS</h3>
          <p className="text-[10px] text-slate-400">100-Epoch Recurrent PPO Benchmarks</p>
        </div>
        <select value={metric} onChange={(e) => setMetric(e.target.value as "winRate" | "centerPull")} className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-200 outline-none">
          <option value="winRate">Win Rate (%)</option>
          <option value="centerPull">Center-Pull (%)</option>
        </select>
      </div>
      <svg viewBox="0 0 310 132" className="w-full overflow-visible">
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = 112 - (tick / 100) * 95;
          return (<g key={tick}><line x1="28" y1={y} x2="298" y2={y} stroke="#1e293b" strokeWidth="1" /><text x="22" y={y + 3} textAnchor="end" className="fill-slate-500 text-[8px]">{tick}</text></g>);
        })}
        <polyline fill="none" stroke="#64748b" strokeWidth="1.2" strokeDasharray="2 2" points={toPts(data.random)} />
        <polyline fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" points={toPts(data.bridgeSpam)} />
        <polyline fill="none" stroke="#f59e0b" strokeWidth="2" points={toPts(data.sparse)} />
        <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points={toPts(data.agent)} />
        {[{ label: "E1", x: 28 }, { label: "E50", x: 163 }, { label: "E100", x: 298 }].map((lbl) => (
          <text key={lbl.label} x={lbl.x} y="126" textAnchor="middle" className="fill-slate-500 text-[8px]">{lbl.label}</text>
        ))}
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
        <span className="flex items-center gap-1.5 text-emerald-400"><span className="h-2 w-2 rounded-full bg-emerald-400" /> PPO-Final (78.6%)</span>
        <span className="flex items-center gap-1.5 text-amber-400"><span className="h-2 w-2 rounded-full bg-amber-400" /> Ablation-Sparse (38.2%)</span>
        <span className="flex items-center gap-1.5 text-sky-400"><span className="h-2 w-2 rounded-full bg-sky-400" /> BridgeSpamBase (24.0%)</span>
        <span className="flex items-center gap-1.5 text-slate-400"><span className="h-2 w-2 rounded-full bg-slate-500" /> RandomBase (9.4%)</span>
      </div>
    </div>
  );
}
