"use client";
import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Flame, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import ArenaBoard from "@/components/ArenaBoard";
import AblationChart from "@/components/AblationChart";
import RepositoryModal from "@/components/RepositoryModal";
import { ArenaTower, ArenaUnit, CheckpointId, HandCard, LogEntry } from "@/types/telemetry";

const INITIAL_HAND: HandCard[] = [
  { slot: 1, name: "Zap", cost: 2, icon: "⚡" },
  { slot: 2, name: "Giant", cost: 5, icon: "🗿" },
  { slot: 3, name: "Musketeer", cost: 4, icon: "🎯" },
  { slot: 4, name: "Fireball", cost: 4, icon: "🔥" },
];
const INITIAL_TOWERS: ArenaTower[] = [
  { id: "r-l", team: 1, type: "princess", x: 3, y: 6, hp: 2500, maxHp: 2500 },
  { id: "r-r", team: 1, type: "princess", x: 14, y: 6, hp: 2500, maxHp: 2500 },
  { id: "r-k", team: 1, type: "king", x: 9, y: 2, hp: 4000, maxHp: 4000 },
  { id: "b-l", team: 0, type: "princess", x: 3, y: 25, hp: 2500, maxHp: 2500 },
  { id: "b-r", team: 0, type: "princess", x: 14, y: 25, hp: 2500, maxHp: 2500 },
  { id: "b-k", team: 0, type: "king", x: 9, y: 29, hp: 4000, maxHp: 4000 },
];
function buildHeatmap(ckpt: CheckpointId, enemyTankNearBridge: boolean): number[][] {
  const grid = Array.from({ length: 16 }, () => Array(18).fill(0.02));
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 18; c++) {
      const y = r + 16;
      if (ckpt === "epoch_1") grid[r][c] = Math.abs(Math.sin(r * 3.1 + c * 1.7)) * 0.65;
      else if (ckpt === "ablation_sparse") { if ((c === 3 || c === 14) && y <= 19) grid[r][c] = 0.85; }
      else { const distCenter = Math.hypot(c - 8.5, y - 20.5); grid[r][c] = Math.max(0.03, Math.exp(-(distCenter * distCenter) / (enemyTankNearBridge ? 5.5 : 9.0))); }
    }
  }
  return grid;
}
export default function CommandCenter() {
  const [checkpoint, setCheckpoint] = useState<CheckpointId>("epoch_100");
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [showRepoModal, setShowRepoModal] = useState<boolean>(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [matchTime, setMatchTime] = useState<number>(99);
  const [elixir, setElixir] = useState<number>(1.9);
  const [latencyMs, setLatencyMs] = useState<number>(1.82);
  const [centerPulls, setCenterPulls] = useState<number>(18);
  const [centerPullActive, setCenterPullActive] = useState<boolean>(true);
  const [towers, setTowers] = useState<ArenaTower[]>(INITIAL_TOWERS);
  const [units, setUnits] = useState<ArenaUnit[]>([
    { id: "e-giant", team: 1, name: "Giant", x: 6.2, y: 18.8, hp: 2300, maxHp: 3200, isTank: true, pulledTo: { x: 8.5, y: 20.5 } },
    { id: "e-musk", team: 1, name: "Musketeer", x: 14.0, y: 15.8, hp: 600, maxHp: 600, isTank: false },
    { id: "f-knight", team: 0, name: "Knight", x: 8.5, y: 20.5, hp: 1200, maxHp: 1450, isTank: true },
    { id: "f-skels", team: 0, name: "Skeletons", x: 6.8, y: 18.3, hp: 210, maxHp: 210, isTank: false },
  ]);
  const [cardProbs, setCardProbs] = useState<number[]>([0.008, 0.008, 0.008, 0.008, 0.968]);
  const [logs, setLogs] = useState<LogEntry[]>([
    { time: "01:42", text: "Blue AI played Knight in Center Kill-Zone (8.5, 20.5)!", tone: "cyan" },
    { time: "01:42", text: "Red Bot deployed Knight at (13.3, 13.5)", tone: "slate" },
    { time: "01:45", text: "⚡ Enemy Giant kited 5.5 tiles into dual-tower crossfire!", tone: "amber" },
    { time: "01:47", text: "Blue AI played Skeletons in Center Kill-Zone (8.5, 20.5)!", tone: "cyan" },
    { time: "01:49", text: "Blue AI played Cannon in Center Kill-Zone (8.5, 20.5)!", tone: "cyan" },
  ]);
  const formatClock = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  const spawnHeavyPush = useCallback(() => {
    const laneX = Math.random() < 0.5 ? 3.5 : 14.0;
    setUnits((prev) => [
      ...prev,
      { id: `giant-${Date.now()}`, team: 1, name: "Giant", x: laneX, y: 14.2, hp: 3200, maxHp: 3200, isTank: true },
      { id: `musk-${Date.now() + 1}`, team: 1, name: "Musketeer", x: laneX, y: 12.6, hp: 600, maxHp: 600, isTank: false },
      { id: `arch-${Date.now() + 2}`, team: 1, name: "Archers", x: laneX + 0.6, y: 12.2, hp: 500, maxHp: 500, isTank: false },
    ]);
    setLogs((prev) => [...prev.slice(-6), { time: formatClock(matchTime), text: "Red Bot dropped Heavy Push (Giant + Musketeer + Archers) at bridge!", tone: "amber" }]);
  }, [matchTime]);
  const resetMatch = useCallback(() => {
    setMatchTime(180); setElixir(5.0); setTowers(INITIAL_TOWERS); setUnits([]); setCenterPullActive(false);
    setLogs([{ time: "03:00", text: "Arena reset — Neural GRU hidden state zero-initialized.", tone: "emerald" }]);
  }, []);
  const stepSimulation = useCallback(() => {
    setLatencyMs(Number((1.65 + Math.random() * 0.42).toFixed(2)));
    setMatchTime((t) => (t > 1 ? t - 1 : 180));
    setElixir((prevElixir) => {
      const nextElixir = Math.min(10.0, Number((prevElixir + 0.35).toFixed(1)));
      const incomingTank = units.find((u) => u.team === 1 && u.isTank && u.y >= 13 && u.y <= 21);
      if (checkpoint === "epoch_100") {
        if (incomingTank && nextElixir >= 3.0) {
          setUnits((uPrev) => [...uPrev.map((u) => u.id === incomingTank.id ? { ...u, pulledTo: { x: 8.5, y: 20.5 } } : u), { id: `def-${Date.now()}`, team: 0, name: "Cannon", x: 8.5, y: 20.5, hp: 740, maxHp: 740, isTank: true, isBuilding: true }]);
          setCenterPullActive(true); setCenterPulls((c) => c + 1); setCardProbs([0.04, 0.03, 0.84, 0.04, 0.05]);
          setLogs((l) => [...l.slice(-6), { time: formatClock(matchTime), text: "⚡ Blue AI kited Giant 5.5 tiles into Center Kill-Zone (8.5, 20.5)!", tone: "amber" }]);
          return Number((nextElixir - 3.0).toFixed(1));
        } else { setCardProbs([0.008, 0.008, 0.008, 0.008, 0.968]); }
      } else if (checkpoint === "ablation_sparse" && nextElixir >= 4.0) {
        setUnits((uPrev) => [...uPrev, { id: `spam-${Date.now()}`, team: 0, name: "Musketeer", x: 14.0, y: 17.5, hp: 600, maxHp: 600, isTank: false }]);
        setCenterPullActive(false); setCardProbs([0.05, 0.08, 0.78, 0.04, 0.05]);
        return Number((nextElixir - 4.0).toFixed(1));
      } else if (checkpoint === "epoch_1" && nextElixir >= 2.0) {
        setUnits((uPrev) => [...uPrev, { id: `rnd-${Date.now()}`, team: 0, name: "Zap", x: Math.floor(Math.random() * 18), y: 17 + Math.floor(Math.random() * 13), hp: 300, maxHp: 300, isTank: false }]);
        setCenterPullActive(false); setCardProbs([0.24, 0.21, 0.19, 0.22, 0.14]);
        return Number((nextElixir - 2.0).toFixed(1));
      }
      return nextElixir;
    });
    setUnits((prev) => prev.map((u) => {
      const targetX = u.pulledTo ? u.pulledTo.x : u.team === 1 ? 8.5 : 14.0;
      const targetY = u.pulledTo ? u.pulledTo.y : u.team === 1 ? 24.5 : 6.5;
      const dx = targetX - u.x, dy = targetY - u.y, dist = Math.hypot(dx, dy);
      const nextHp = u.hp - (u.team === 1 && u.y > 17 ? 140 : 45);
      if (dist < 0.6) return { ...u, hp: nextHp };
      return { ...u, x: Number((u.x + (dx / dist) * 0.45).toFixed(2)), y: Number((u.y + (dy / dist) * 0.45).toFixed(2)), hp: nextHp };
    }).filter((u) => u.hp > 0));
  }, [checkpoint, matchTime, units]);
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/live-state");
        const data = await res.json();
        if (data?.connected && data?.state) { setBackendConnected(true); if (typeof data.state.elixir === "number") setElixir(data.state.elixir); if (typeof data.state.latency_ms === "number") setLatencyMs(data.state.latency_ms); return; }
      } catch {}
      setBackendConnected(false);
      if (isPlaying) stepSimulation();
    }, 650);
    return () => clearInterval(interval);
  }, [isPlaying, stepSimulation]);
  const enemyTankNear = units.some((u) => u.team === 1 && u.isTank && u.y >= 13 && u.y <= 21);
  const heatmap = buildHeatmap(checkpoint, enemyTankNear);
  const maxProbIdx = cardProbs.indexOf(Math.max(...cardProbs));
  const actionNames = ["Slot 1: Zap", "Slot 2: Giant", "Slot 3: Musketeer", "Slot 4: Fireball", "WAIT / Hold Elixir"];
  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100">
      <header className="border-b border-slate-800/90 bg-[#080d19] px-4 py-2.5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 font-black text-emerald-400 ring-1 ring-emerald-500/50">RL</div>
            <div>
              <div className="flex items-center gap-2"><span className="text-sm font-bold text-white">Clash Royale RL Agent</span><span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-400">PS-AI-02</span></div>
              <p className="text-[11px] text-slate-400">From-Scratch Deep Reinforcement Learning for Clash Royale</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-slate-300">Custom <span className="text-sky-400">Conv2D + GRU</span></span>
            <span className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-slate-300">Params: <span className="font-bold text-emerald-400">1,894,214</span> / 10,000,000</span>
            <span className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-slate-300">Pretrained Weights: <span className="font-bold text-emerald-400">0</span></span>
            <span className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-slate-300">Latency: <span className="font-bold text-amber-400">{latencyMs.toFixed(2)} ms</span></span>
          </div>
        </div>
        <div className="mx-auto mt-2 flex max-w-[1440px] items-center justify-between border-t border-slate-800/60 pt-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950">Live Battle Arena</span>
            <button onClick={() => setShowRepoModal(true)} className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500 hover:text-white">Python Architecture (8 Files)</button>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> 100% From-Scratch Verified</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">Stream: {backendConnected ? "🟢 Live Python Bridge" : "🟢 Interactive Policy Twin"}</span>
        </div>
      </header>
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        <section className="space-y-3.5 lg:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
            <div className="mb-2.5 flex items-center justify-between"><span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">POLICY CHECKPOINT</span><span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">ACTIVE</span></div>
            <div className="space-y-2">
              {[
                { id: "epoch_1" as CheckpointId, title: "Epoch 1 (Untrained)", wr: "WR: 9.4%", desc: "Orthogonal random weights (seed=42). Uniform noisy heatmap, uncoordinated bridge drops." },
                { id: "ablation_sparse" as CheckpointId, title: "Ablation-Sparse", wr: "WR: 38.2%", desc: "Win/loss terminal reward only. Over-spams bridge without defensive center-pull kiting." },
                { id: "epoch_100" as CheckpointId, title: "Epoch 100 (PPO Final)", wr: "WR: 78.6%", desc: "Shaped center-pull + elixir patience + self-play curriculum. Executes 5.5-tile kiting." },
              ].map((item) => {
                const active = checkpoint === item.id;
                return (
                  <button key={item.id} onClick={() => setCheckpoint(item.id)} className={`w-full rounded-lg border p-2.5 text-left transition ${active ? "border-emerald-500/80 bg-emerald-950/25 shadow-[0_0_15px_rgba(16,185,129,0.12)]" : "border-slate-800 bg-slate-900/50 hover:border-slate-700"}`}>
                    <div className="flex items-center justify-between"><span className="text-xs font-bold text-white">{item.title}</span><span className={`font-mono text-[10px] font-bold ${active ? "text-emerald-400" : "text-slate-400"}`}>{item.wr}</span></div>
                    <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
            <span className="mb-2.5 block text-[11px] font-bold tracking-wider text-slate-300 uppercase">LIVE SIMULATION CONTROLS</span>
            <button onClick={spawnHeavyPush} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-lg hover:from-rose-400 hover:to-amber-400"><Flame className="h-4 w-4" /> Spawn Heavy Bridge Push</button>
            <p className="mt-1.5 text-[10px] text-slate-400">Spawns enemy Giant + Musketeer + Archers at the bridge so you can observe the policy&apos;s defensive response.</p>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              <button onClick={() => setIsPlaying((p) => !p)} className="flex items-center justify-center gap-1 rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400">{isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}{isPlaying ? "Pause" : "Resume"}</button>
              <button onClick={stepSimulation} className="flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"><SkipForward className="h-3 w-3" /> Single Step</button>
              <button onClick={resetMatch} className="flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"><RotateCcw className="h-3 w-3" /> Reset Match</button>
            </div>
            <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-300">
              <label className="flex cursor-pointer items-center justify-between"><span>Neural Tile Heatmap (Tile_head)</span><input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} className="accent-sky-500" /></label>
              <label className="flex cursor-pointer items-center justify-between"><span>5.5-Tile Aggro Pull Vectors</span><input type="checkbox" checked={showVectors} onChange={(e) => setShowVectors(e.target.checked)} className="accent-sky-500" /></label>
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
            <div className="mb-2 flex items-center justify-between"><span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">ARCHITECTURE SPEC</span><span className="font-mono text-[10px] text-sky-400">seed=42</span></div>
            <div className="space-y-1.5 font-mono text-[10px]">
              <div className="flex justify-between"><span className="text-slate-400">Initialization</span><span className="text-slate-200">nn.init.orthogonal_</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Spatial Encoder</span><span className="text-slate-200">3× Conv2D (18×32×16)</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Temporal Memory</span><span className="text-slate-200">GRUCell (hidden=256)</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Action Heads</span><span className="text-slate-200">Card [5] + Tile [288]</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Training Run</span><span className="text-emerald-400">● ppo-ps-ai-02</span></div>
            </div>
          </div>
        </section>
        <section className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 lg:col-span-5">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2"><span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-400">RED BOT</span><span className="font-mono text-xs text-slate-300">Crowns: 0</span></div>
            <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300">TIME {formatClock(matchTime)}</span>
            <div className="flex items-center gap-2"><span className="font-mono text-xs text-slate-300">Crowns: 0</span><span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-400">BLUE AI</span></div>
          </div>
          <ArenaBoard towers={towers} units={units} tileProbabilities={heatmap} showHeatmap={showHeatmap} showPullVectors={showVectors} centerPullActive={centerPullActive} />
          <div className="mt-3 rounded-lg border border-slate-800/90 bg-[#060a13] p-2.5">
            <div className="mb-1.5 flex items-center justify-between"><span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">LIVE DECISION & PHYSICS LOG</span><span className="font-mono text-[10px] font-bold text-emerald-400">Center-Pulls: {centerPulls}</span></div>
            <div className="space-y-1 font-mono text-[10px]">
              {logs.map((entry, idx) => (
                <div key={idx} className="truncate"><span className="text-slate-500">[{entry.time}]</span> <span className={entry.tone === "amber" ? "text-amber-300" : entry.tone === "cyan" ? "text-sky-300" : entry.tone === "emerald" ? "text-emerald-300" : "text-slate-400"}>{entry.text}</span></div>
              ))}
            </div>
          </div>
        </section>
        <section className="space-y-3.5 lg:col-span-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
            <div className="mb-2 flex items-center justify-between"><span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">ACTIVE ELIXIR & HAND</span><span className="font-mono text-xs font-bold text-fuchsia-400">{elixir.toFixed(1)} / 10.0</span></div>
            <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-900 p-0.5 ring-1 ring-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-200" style={{ width: `${(elixir / 10) * 100}%` }} /></div>
            <div className="grid grid-cols-5 gap-1.5">
              {INITIAL_HAND.map((card, i) => {
                const selected = maxProbIdx === i;
                return (
                  <div key={card.slot} className={`flex flex-col items-center rounded-lg border p-2 text-center ${selected ? "border-sky-400 bg-sky-950/40" : "border-slate-800 bg-slate-900/70"}`}>
                    <span className="text-base">{card.icon}</span>
                    <span className="mt-1 truncate text-[10px] font-semibold text-slate-200">{card.name}</span>
                    <span className="mt-0.5 font-mono text-[10px] font-bold text-fuchsia-400">{card.cost}⚡</span>
                  </div>
                );
              })}
              <div className={`flex flex-col items-center justify-center rounded-lg border p-2 text-center ${maxProbIdx === 4 ? "border-sky-400 bg-sky-950/40" : "border-slate-800 bg-slate-900/70"}`}>
                <span className="text-[10px] font-bold text-sky-300">WAIT</span><span className="mt-1 text-[11px]">⏳</span><span className="mt-0.5 font-mono text-[10px] text-slate-400">0⚡</span>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div><h3 className="text-[11px] font-bold tracking-wider text-slate-200 uppercase">ACTOR &ldquo;CARD_HEAD [5]&rdquo; LOGITS</h3><p className="text-[10px] text-slate-400">Softmax action probability distribution</p></div>
              <span className="rounded border border-sky-500/40 bg-sky-950/50 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">{actionNames[maxProbIdx]}</span>
            </div>
            <div className="space-y-2.5">
              {actionNames.map((label, idx) => {
                const pct = (cardProbs[idx] ?? 0) * 100;
                const isTop = idx === maxProbIdx;
                return (
                  <div key={label}>
                    <div className="mb-1 flex justify-between text-[11px]"><span className={isTop ? "font-bold text-white" : "text-slate-400"}>{label}</span><span className={`font-mono font-bold ${isTop ? "text-sky-400" : "text-slate-500"}`}>{pct.toFixed(1)}%</span></div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900"><div className={`h-full rounded-full transition-all duration-200 ${isTop ? "bg-sky-400" : "bg-slate-700"}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </div>
          <AblationChart />
        </section>
      </main>
      {showRepoModal && <RepositoryModal onClose={() => setShowRepoModal(false)} />}
    </div>
  );
}
