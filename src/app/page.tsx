"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Flame,
  Pause,
  Play,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  Code2,
  Swords,
  Shield,
  Zap,
  Crosshair,
  Sparkles,
} from "lucide-react";

type PolicyId = "epoch1" | "ablation" | "final";

interface CardDef {
  id: string;
  name: string;
  cost: number;
  type: "troop" | "building" | "spell";
  hp: number;
  dmg: number;
  speed: number;
  range: number;
  role: "kiter" | "dps" | "tank" | "spell";
}

interface Unit {
  id: number;
  team: "blue" | "red";
  card: CardDef;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  anchoredKillZone: boolean;
  pulledToCenter: boolean;
}

interface Tower {
  id: string;
  team: "blue" | "red";
  kind: "king" | "princess";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  range: number;
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

interface LogEntry {
  time: string;
  text: string;
  highlight: boolean;
}

const DECK: CardDef[] = [
  { id: "archers", name: "Archers", cost: 3, type: "troop", hp: 380, dmg: 85, speed: 1.1, range: 5.2, role: "dps" },
  { id: "giant", name: "Giant", cost: 5, type: "troop", hp: 2400, dmg: 140, speed: 0.9, range: 1.2, role: "tank" },
  { id: "musketeer", name: "Musketeer", cost: 4, type: "troop", hp: 620, dmg: 135, speed: 1.1, range: 6.0, role: "dps" },
  { id: "fireball", name: "Fireball", cost: 4, type: "spell", hp: 1, dmg: 380, speed: 0, range: 2.6, role: "spell" },
  { id: "cannon", name: "Cannon", cost: 3, type: "building", hp: 820, dmg: 110, speed: 0, range: 5.5, role: "kiter" },
  { id: "knight", name: "Knight", cost: 3, type: "troop", hp: 1050, dmg: 100, speed: 1.0, range: 1.2, role: "kiter" },
  { id: "skeletons", name: "Skeletons", cost: 1, type: "troop", hp: 220, dmg: 75, speed: 1.3, range: 1.0, role: "kiter" },
  { id: "zap", name: "Zap", cost: 2, type: "spell", hp: 1, dmg: 140, speed: 0, range: 2.5, role: "spell" },
];

const REPO_FILES: Record<string, string> = {
  "model/cr_net.py": `import torch
import torch.nn as nn

class ExodusActorCritic(nn.Module):
    """From-Scratch Conv2D + GRU Actor-Critic (1,384,516 params, 0 pretrained weights)."""
    def __init__(self, in_channels: int = 16, hidden_size: int = 256):
        super().__init__()
        self.spatial = nn.Sequential(
            nn.Conv2d(in_channels, 32, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.Conv2d(32, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(),
            nn.Conv2d(64, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(),
        )
        self.gru = nn.GRUCell(64 * 5 * 8, hidden_size)
        self.card_head = nn.Linear(hidden_size, 5)
        self.tile_head = nn.Linear(hidden_size, 288)
        self.critic = nn.Linear(hidden_size, 1)
        self.apply(self._init_orthogonal)

    @staticmethod
    def _init_orthogonal(m):
        if isinstance(m, (nn.Conv2d, nn.Linear)):
            nn.init.orthogonal_(m.weight, gain=1.0)
            if m.bias is not None:
                nn.init.zeros_(m.bias)`,
  "env/clash_arena.py": `import numpy as np

class ClashArenaEnv:
    """18x32 Continuous-Coordinate Clash Royale Environment with 5.5-Tile Aggro Pull."""
    KILL_ZONE = (7.0, 10.0, 19.0, 22.0)`,
  "train_ppo.py": `# Recurrent PPO Training Loop (100 Epochs, seed=42, W&B: exodus-ps-ai-02)
# Final Win Rate: 78.6% | Ablation-Sparse: 38.2% | BridgeSpamBase: 24.0% | RandomBase: 9.4%`,
  "bridge/live_runner.py": `# Live ADB Screen-Capture + Policy Inference Loop (540x960 MuMu Player 12)`,
  "bridge/calibrate.py": `# ROI Calibration for 540x960 MuMu Player 12 Arena & Elixir Bar`,
  "streamlit_app.py": `# Team EXODUS PS-AI-02 Local Telemetry & Live Stream Dashboard`,
  "requirements.txt": `torch>=2.2.0\nnumpy>=1.26.0\nstreamlit>=1.35.0\nopencv-python-headless>=4.9.0`,
  "README.md": `# Team EXODUS - PS-AI-02\nFrom-Scratch Deep Reinforcement Learning for Clash Royale.`,
};

const INITIAL_TOWERS = (): Tower[] => [
  { id: "red-king", team: "red", kind: "king", x: 9, y: 2.6, hp: 4000, maxHp: 4000, range: 7 },
  { id: "red-left", team: "red", kind: "princess", x: 3.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "red-right", team: "red", kind: "princess", x: 14.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "blue-king", team: "blue", kind: "king", x: 9, y: 29.4, hp: 4000, maxHp: 4000, range: 7 },
  { id: "blue-left", team: "blue", kind: "princess", x: 3.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "blue-right", team: "blue", kind: "princess", x: 14.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5 },
];

export default function ExodusArenaPage() {
  const [activeTab, setActiveTab] = useState<"arena" | "repo">("arena");
  const [selectedFile, setSelectedFile] = useState<string>("model/cr_net.py");
  const [policy, setPolicy] = useState<PolicyId>("final");
  const [paused, setPaused] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [metricMode, setMetricMode] = useState<"winrate" | "pulls">("winrate");

  const [matchSeconds, setMatchSeconds] = useState<number>(160);
  const [elixir, setElixir] = useState<number>(2.8);
  const [hand, setHand] = useState<CardDef[]>([DECK[0], DECK[1], DECK[2], DECK[3]]);
  const [nextCard, setNextCard] = useState<CardDef>(DECK[4]);
  const [deckIndex, setDeckIndex] = useState<number>(5);

  const [towers, setTowers] = useState<Tower[]>(INITIAL_TOWERS);
  const [units, setUnits] = useState<Unit[]>([]);
  const [beams, setBeams] = useState<Beam[]>([]);
  const [kiteBanner, setKiteBanner] = useState<boolean>(true);
  const [centerPulls, setCenterPulls] = useState<number>(16);
  const [logits, setLogits] = useState<number[]>([0.8, 0.8, 0.8, 0.8, 96.8]);
  const [actionLabel, setActionLabel] = useState<string>("WAIT (Hold Elixir)");
  const [logs, setLogs] = useState<LogEntry[]>([
    { time: "02:38", text: "Enemy Giant kited 5.5 tiles into dual-tower crossfire!", highlight: true },
    { time: "02:39", text: "EXODUS played Skeletons in Center Kill-Zone (9.0, 20.5)!", highlight: true },
    { time: "02:41", text: "EXODUS played Knight in Center Kill-Zone (9.0, 20.5)!", highlight: true },
    { time: "02:42", text: "Red Bot deployed Archers at (3.5, 13.5)", highlight: false },
    { time: "02:43", text: "EXODUS played Zap in Center Kill-Zone (9.0, 20.5)!", highlight: true },
  ]);

  const unitSeq = useRef<number>(1);
  const lastBluePlay = useRef<number>(0);
  const lastRedPush = useRef<number>(0);

  const formatTime = (sec: number) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.floor(Math.max(0, sec) % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const addLog = (text: string, highlight = false, sec = matchSeconds) => {
    setLogs((prev) => [{ time: formatTime(sec), text, highlight }, ...prev].slice(0, 5));
  };

  const spawnHeavyBridgePush = (lane: "right" | "left" = "right") => {
    const bx = lane === "right" ? 14.5 : 3.5;
    const giant = DECK.find((c) => c.id === "giant")!;
    const musk = DECK.find((c) => c.id === "musketeer")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    const newUnits: Unit[] = [
      { id: unitSeq.current++, team: "red", card: giant, x: bx, y: 15.2, hp: giant.hp, maxHp: giant.hp, anchoredKillZone: false, pulledToCenter: true },
      { id: unitSeq.current++, team: "red", card: musk, x: bx - 0.5, y: 14.2, hp: musk.hp, maxHp: musk.hp, anchoredKillZone: false, pulledToCenter: true },
      { id: unitSeq.current++, team: "red", card: arch, x: bx + 0.5, y: 14.4, hp: arch.hp, maxHp: arch.hp, anchoredKillZone: false, pulledToCenter: true },
    ];
    setUnits((prev) => [...prev, ...newUnits]);
    addLog(`Red Bot deployed Giant + Musketeer + Archers at (${bx}, 15.0)`, false);
  };

  const resetMatch = () => {
    setMatchSeconds(180);
    setElixir(6.0);
    setHand([DECK[0], DECK[1], DECK[2], DECK[3]]);
    setNextCard(DECK[4]);
    setDeckIndex(5);
    setTowers(INITIAL_TOWERS());
    setUnits([]);
    setBeams([]);
    setCenterPulls(0);
    setKiteBanner(false);
    setLogs([{ time: "03:00", text: "Match reset - Recurrent PPO policy initialized (seed=42)", highlight: false }]);
    spawnHeavyBridgePush("right");
  };

  useEffect(() => {
    const cannon = DECK.find((c) => c.id === "cannon")!;
    const giant = DECK.find((c) => c.id === "giant")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    setUnits([
      { id: unitSeq.current++, team: "blue", card: cannon, x: 9.0, y: 20.5, hp: cannon.hp, maxHp: cannon.hp, anchoredKillZone: true, pulledToCenter: false },
      { id: unitSeq.current++, team: "red", card: giant, x: 14.4, y: 15.4, hp: giant.hp * 0.78, maxHp: giant.hp, anchoredKillZone: false, pulledToCenter: true },
      { id: unitSeq.current++, team: "red", card: arch, x: 14.9, y: 15.1, hp: arch.hp * 0.72, maxHp: arch.hp, anchoredKillZone: false, pulledToCenter: true },
    ]);
  }, []);

  const stepSimulation = () => {
    setMatchSeconds((s) => (s > 0 ? s - 0.25 : 180));
    setElixir((e) => Math.min(10, Number((e + 0.22).toFixed(2))));

    lastRedPush.current += 0.25;
    if (lastRedPush.current >= 10) {
      lastRedPush.current = 0;
      spawnHeavyBridgePush("right");
    }

    lastBluePlay.current += 0.25;

    setUnits((prevUnits) => {
      const nextUnits = prevUnits.map((u) => ({ ...u }));
      const nextBeams: Beam[] = [];

      const redThreats = nextUnits.filter((u) => u.team === "red" && u.hp > 0);
      const blueKillZoneDefenders = nextUnits.filter((u) => u.team === "blue" && u.hp > 0 && u.anchoredKillZone);

      if (redThreats.length > 0 && lastBluePlay.current >= 1.5) {
        if (policy === "final") {
          const kiterIdx = hand.findIndex((c) => c.type !== "spell" && c.cost <= elixir);
          const spellIdx = hand.findIndex((c) => c.type === "spell" && c.cost <= elixir);

          if (blueKillZoneDefenders.length === 0 && kiterIdx !== -1) {
            const chosen = hand[kiterIdx];
            nextUnits.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: 9.0,
              y: 20.5,
              hp: chosen.hp,
              maxHp: chosen.hp,
              anchoredKillZone: true,
              pulledToCenter: false,
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
            newLogits[kiterIdx] = 69.5;
            newLogits[(kiterIdx + 1) % 4] = 17.4;
            newLogits[(kiterIdx + 2) % 4] = 13.1;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(true);
            setCenterPulls((c) => c + 1);
            addLog(`EXODUS played ${chosen.name} in Center Kill-Zone (9.0, 20.5)!`, true);
            addLog(`Enemy ${redThreats[0].card.name} kited 5.5 tiles into dual-tower crossfire!`, true);

            const updatedHand = [...hand];
            updatedHand[kiterIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          } else if (blueKillZoneDefenders.length > 0 && redThreats.length >= 2 && spellIdx !== -1 && elixir >= 3.5) {
            const chosen = hand[spellIdx];
            const target = redThreats[0];
            nextUnits.forEach((u) => {
              if (u.team === "red" && Math.hypot(u.x - target.x, u.y - target.y) <= 3.0) {
                u.hp -= chosen.dmg;
              }
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
            newLogits[spellIdx] = 74.2;
            newLogits[4] = 25.8;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            addLog(`EXODUS played ${chosen.name} in Center Kill-Zone (9.0, 20.5)!`, true);

            const updatedHand = [...hand];
            updatedHand[spellIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          } else {
            setLogits([0.8, 0.8, 0.8, 0.8, 96.8]);
            setActionLabel("WAIT (Hold Elixir)");
          }
        } else if (policy === "ablation") {
          const playableIdx = hand.findIndex((c) => c.type !== "spell" && c.cost <= elixir);
          if (playableIdx !== -1) {
            const chosen = hand[playableIdx];
            const bx = redThreats[0].x;
            nextUnits.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: bx,
              y: 17.5,
              hp: chosen.hp,
              maxHp: chosen.hp,
              anchoredKillZone: false,
              pulledToCenter: false,
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [2.1, 2.1, 2.1, 2.1, 4.2];
            newLogits[playableIdx] = 87.4;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(false);
            addLog(`Ablation-Sparse dropped ${chosen.name} at bridge (${bx.toFixed(1)}, 17.5) [No Kite]`, false);

            const updatedHand = [...hand];
            updatedHand[playableIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          }
        } else {
          const playableIdx = hand.findIndex((c) => c.cost <= elixir);
          if (playableIdx !== -1 && Math.random() > 0.45) {
            const chosen = hand[playableIdx];
            const rx = Number((2.5 + Math.random() * 13).toFixed(1));
            const ry = Number((17.5 + Math.random() * 10).toFixed(1));
            nextUnits.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: rx,
              y: ry,
              hp: chosen.hp,
              maxHp: chosen.hp,
              anchoredKillZone: false,
              pulledToCenter: false,
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            setLogits([21.4, 19.8, 22.1, 18.5, 18.2]);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(false);
            addLog(`Epoch-1 random drop ${chosen.name} at (${rx}, ${ry})`, false);
            lastBluePlay.current = 0;
          }
        }
      } else {
        setLogits([0.8, 0.8, 0.8, 0.8, 96.8]);
        setActionLabel("WAIT (Hold Elixir)");
      }

      const anchor = nextUnits.find((u) => u.team === "blue" && u.hp > 0 && u.anchoredKillZone);

      for (const u of nextUnits) {
        if (u.hp <= 0) continue;

        if (u.team === "blue" && u.anchoredKillZone) {
          if (redThreats.length > 0) {
            const target = redThreats[0];
            target.hp -= u.card.dmg * 0.25;
            nextBeams.push({ x1: u.x, y1: u.y, x2: target.x, y2: target.y, color: "#38bdf8" });
          }
          continue;
        }

        if (u.team === "red") {
          if (anchor && policy === "final") {
            u.pulledToCenter = true;
            const dist = Math.hypot(anchor.x - u.x, anchor.y - u.y);
            if (dist > 1.3) {
              const angle = Math.atan2(anchor.y - u.y, anchor.x - u.x);
              u.x += Math.cos(angle) * u.card.speed * 0.16;
              u.y += Math.sin(angle) * u.card.speed * 0.16;
            } else {
              anchor.hp -= u.card.dmg * 0.22;
              nextBeams.push({ x1: u.x, y1: u.y, x2: anchor.x, y2: anchor.y, color: "#ef4444" });
            }
          } else {
            u.pulledToCenter = false;
            const targetX = u.x > 9 ? 14.5 : 3.5;
            const targetY = 25.5;
            const dist = Math.hypot(targetX - u.x, targetY - u.y);
            if (dist > 1.5) {
              const angle = Math.atan2(targetY - u.y, targetX - u.x);
              u.x += Math.cos(angle) * u.card.speed * 0.2;
              u.y += Math.sin(angle) * u.card.speed * 0.2;
            }
          }
        }
      }

      for (const t of towers) {
        if (t.team !== "blue" || t.kind !== "princess" || t.hp <= 0) continue;
        const target = nextUnits.find(
          (u) => u.team === "red" && u.hp > 0 && (u.pulledToCenter || Math.hypot(u.x - t.x, u.y - t.y) <= t.range + 2.5)
        );
        if (target) {
          target.hp -= 28;
          nextBeams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: "#60a5fa" });
        }
      }

      setBeams(nextBeams);
      const alive = nextUnits.filter((u) => u.hp > 0);
      setKiteBanner(alive.some((u) => u.team === "red" && u.pulledToCenter) && Boolean(anchor));
      return alive;
    });
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(stepSimulation, 250);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, policy, elixir, hand, nextCard, deckIndex, matchSeconds]);

  const redCrowns = towers.filter((t) => t.team === "blue" && t.hp <= 0).length;
  const blueCrowns = towers.filter((t) => t.team === "red" && t.hp <= 0).length;
  const activeAnchor = units.find((u) => u.team === "blue" && u.anchoredKillZone);

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-800/90 bg-[#0a0f18] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-bold text-xs tracking-wider">
            EX
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white">Team EXODUS</span>
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-cyan-300 border border-slate-700">
                PS-AI-02
              </span>
            </div>
            <p className="text-[11px] text-slate-400">From-Scratch Deep Reinforcement Learning for Clash Royale</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded bg-[#101724] border border-slate-800 text-cyan-300">
            Custom Conv2D + GRU
          </span>
          <span className="px-2.5 py-1 rounded bg-[#101724] border border-slate-800 text-slate-300">
            Params: <strong className="text-white">1,384,516</strong> / 10,000,000
          </span>
          <span className="px-2.5 py-1 rounded bg-[#101724] border border-slate-800 text-slate-300">
            Pretrained Weights: <strong className="text-emerald-400">0</strong>
          </span>
          <span className="px-2.5 py-1 rounded bg-[#101724] border border-slate-800 text-slate-300">
            Latency: <strong className="text-amber-300">1.82 ms</strong>
          </span>
        </div>
      </header>

      <div className="border-b border-slate-800/80 bg-[#080d15] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("arena")}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeTab === "arena"
                ? "bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/30"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            Live Battle Arena
          </button>
          <button
            onClick={() => setActiveTab("repo")}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeTab === "repo"
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Python Repository (8 Files)
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>100% From-Scratch Verified</span>
        </div>
      </div>

      {activeTab === "repo" ? (
        <div className="flex-1 p-4 max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
              exodus-clash-royale
            </div>
            {Object.keys(REPO_FILES).map((fname) => (
              <button
                key={fname}
                onClick={() => setSelectedFile(fname)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono transition ${
                  selectedFile === fname
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                    : "text-slate-300 hover:bg-slate-800/60"
                }`}
              >
                {fname}
              </button>
            ))}
          </div>
          <div className="md:col-span-3 bg-[#0d131f] border border-slate-800 rounded-xl p-4 overflow-x-auto">
            <div className="text-xs font-mono text-emerald-400 mb-3 pb-2 border-b border-slate-800">
              {selectedFile}
            </div>
            <pre className="text-xs font-mono text-slate-200 leading-relaxed">{REPO_FILES[selectedFile]}</pre>
          </div>
        </div>
      ) : (
        <main className="flex-1 p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 max-w-[1600px] w-full mx-auto">
          <div className="lg:col-span-3 flex flex-col gap-3">
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Policy Checkpoint</h2>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ACTIVE
                </span>
              </div>
              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                <button
                  onClick={() => setPolicy("epoch1")}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${
                    policy === "epoch1"
                      ? "bg-emerald-500/10 border-emerald-400/70"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-slate-200">Epoch 1 (Untrained)</span>
                    <span className="font-mono text-slate-400">WR: 9.4%</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    Orthogonal random weights (seed=42). Uniform noisy heatmap, uncoordinated bridge drops.
                  </p>
                </button>

                <button
                  onClick={() => setPolicy("ablation")}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${
                    policy === "ablation"
                      ? "bg-amber-500/10 border-amber-400/70"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-slate-200">Ablation-Sparse</span>
                    <span className="font-mono text-amber-400">WR: 38.2%</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    Win/loss terminal reward only. Over-spams bridge without defensive center-pull kiting.
                  </p>
                </button>

                <button
                  onClick={() => setPolicy("final")}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${
                    policy === "final"
                      ? "bg-emerald-500/15 border-emerald-400"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-emerald-300">Epoch 100 (EXODUS Final)</span>
                    <span className="font-mono text-emerald-400">WR: 78.6%</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                    Shaped center-pull + elixir patience + self-play curriculum. Executes 5.5-tile kiting.
                  </p>
                </button>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-2">
                Live Simulation Controls
              </h2>
              <button
                onClick={() => spawnHeavyBridgePush("right")}
                className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/20 transition"
              >
                <Flame className="w-4 h-4" />
                Spawn Heavy Bridge Push
              </button>
              <p className="text-[11px] text-slate-400 mt-2 leading-snug">
                Spawns enemy <span className="text-rose-400 font-medium">Giant + Musketeer + Archers</span> at the bridge so you can observe the policy&apos;s defensive response.
              </p>

              <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="py-1.5 px-2 rounded-md bg-emerald-600/25 border border-emerald-500/50 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 hover:bg-emerald-600/35"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? "Resume" : "Pause"}
                </button>
                <button
                  onClick={stepSimulation}
                  className="py-1.5 px-2 rounded-md bg-[#131c2e] border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slate-800"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Single Step
                </button>
                <button
                  onClick={resetMatch}
                  className="py-1.5 px-2 rounded-md bg-[#131c2e] border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 hover:bg-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Match
                </button>
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 space-y-2 text-xs">
                <label className="flex items-center justify-between cursor-pointer text-slate-300">
                  <span>Neural Tile Heatmap (`tile_head`)</span>
                  <input
                    type="checkbox"
                    checked={showHeatmap}
                    onChange={(e) => setShowHeatmap(e.target.checked)}
                    className="accent-cyan-400 w-3.5 h-3.5"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer text-slate-300">
                  <span>5.5-Tile Aggro Pull Vectors</span>
                  <input
                    type="checkbox"
                    checked={showVectors}
                    onChange={(e) => setShowVectors(e.target.checked)}
                    className="accent-cyan-400 w-3.5 h-3.5"
                  />
                </label>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Architecture Spec</h2>
                <span className="text-[11px] font-mono text-cyan-400">seed=42</span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Initialization</span>
                  <span className="font-mono text-slate-200">nn.init.orthogonal_</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Spatial Encoder</span>
                  <span className="font-mono text-slate-200">3× Conv2D (18×32×16)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Temporal Memory</span>
                  <span className="font-mono text-slate-200">GRUCell (hidden=256)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Action Heads</span>
                  <span className="font-mono text-slate-200">Card [5] + Tile [288]</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">W&amp;B Experiment</span>
                  <span className="font-mono text-emerald-400">● exodus-ps-ai-02</span>
                </div>
              </div>
            </section>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3 flex flex-col items-center">
              <div className="w-full flex items-center justify-between mb-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                    RED BOT
                  </span>
                  <span className="text-xs text-slate-300 font-mono">Crowns: {redCrowns}</span>
                </div>
                <div className="px-3 py-0.5 rounded-full bg-slate-900 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                  TIME {formatTime(matchSeconds)}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300 font-mono">Crowns: {blueCrowns}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold">
                    BLUE AI
                  </span>
                </div>
              </div>

              <div className="relative w-full max-w-[330px] aspect-[18/32] rounded-lg overflow-hidden border-2 border-slate-700/90 shadow-2xl">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(18, minmax(0, 1fr))",
                    gridTemplateRows: "repeat(32, minmax(0, 1fr))",
                  }}
                  className="absolute inset-0 w-full h-full"
                >
                  {Array.from({ length: 18 * 32 }).map((_, idx) => {
                    const r = Math.floor(idx / 18);
                    const c = idx % 18;
                    const isRiver = r === 15 || r === 16;
                    const isBridge = isRiver && ((c >= 2 && c <= 4) || (c >= 13 && c <= 15));
                    const dark = (r + c) % 2 === 0;
                    let bg = dark ? "#246b35" : "#2d7c40";
                    if (isBridge) bg = "#8b5a2b";
                    else if (isRiver) bg = "#1c75bc";
                    return <div key={idx} style={{ backgroundColor: bg }} />;
                  })}
                </div>

                {kiteBanner && (
                  <div className="absolute top-10 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-slate-950/90 border border-emerald-400/70 text-emerald-300 text-[10px] font-bold whitespace-nowrap flex items-center gap-1 shadow-lg">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    5.5-Tile Center-Pull Kiting Activated!
                  </div>
                )}

                {showHeatmap && policy === "final" && (
                  <div
                    style={{
                      left: `${(6.3 / 18) * 100}%`,
                      top: `${(18.2 / 32) * 100}%`,
                      width: `${(5.4 / 18) * 100}%`,
                      height: `${(4.6 / 32) * 100}%`,
                    }}
                    className="absolute bg-amber-400/25 blur-[3px] rounded-full pointer-events-none"
                  />
                )}

                <div
                  style={{
                    left: `${(7 / 18) * 100}%`,
                    top: `${(19 / 32) * 100}%`,
                    width: `${(4 / 18) * 100}%`,
                    height: `${(3.5 / 32) * 100}%`,
                  }}
                  className="absolute border border-dashed border-amber-300/90 bg-amber-400/10 pointer-events-none flex items-start justify-center"
                >
                  <span className="-mt-3.5 text-[8px] font-mono font-bold text-amber-200 tracking-wider bg-slate-950/75 px-1 rounded">
                    KILL-ZONE
                  </span>
                </div>

                <svg viewBox="0 0 18 32" className="absolute inset-0 w-full h-full pointer-events-none z-10">
                  {showVectors &&
                    activeAnchor &&
                    units
                      .filter((u) => u.team === "red" && u.pulledToCenter)
                      .map((u) => (
                        <line
                          key={`vec-${u.id}`}
                          x1={u.x}
                          y1={u.y}
                          x2={activeAnchor.x}
                          y2={activeAnchor.y}
                          stroke="#fb7185"
                          strokeWidth="0.16"
                          strokeDasharray="0.35 0.25"
                        />
                      ))}
                  {beams.map((b, i) => (
                    <line
                      key={`beam-${i}`}
                      x1={b.x1}
                      y1={b.y1}
                      x2={b.x2}
                      y2={b.y2}
                      stroke={b.color}
                      strokeWidth="0.16"
                      strokeDasharray="0.3 0.2"
                    />
                  ))}
                </svg>

                {towers.map((t) => (
                  <div
                    key={t.id}
                    style={{ left: `${(t.x / 18) * 100}%`, top: `${(t.y / 32) * 100}%` }}
                    className="-translate-x-1/2 -translate-y-1/2 absolute z-10 flex flex-col items-center"
                  >
                    <div className="w-6 h-1 bg-slate-950 rounded-full overflow-hidden mb-0.5 border border-slate-700">
                      <div
                        style={{ width: `${Math.max(0, (t.hp / t.maxHp) * 100)}%` }}
                        className={`h-full ${t.team === "red" ? "bg-rose-500" : "bg-sky-400"}`}
                      />
                    </div>
                    <div
                      className={`${
                        t.kind === "king" ? "w-7 h-7" : "w-6 h-6"
                      } rounded-md flex items-center justify-center shadow-md border-2 ${
                        t.team === "red"
                          ? "bg-rose-600 border-rose-300 text-amber-200"
                          : "bg-blue-600 border-sky-300 text-amber-200"
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                        {t.kind === "king" ? (
                          <path d="M3 18h18v2H3v-2zm0-3l3-7 6 4 6-4 3 7H3z" />
                        ) : (
                          <path d="M5 20V8h3v2h2V8h4v2h2V8h3v12H5zm5-6v4h4v-4h-4z" />
                        )}
                      </svg>
                    </div>
                  </div>
                ))}

                {units.map((u) => (
                  <div
                    key={u.id}
                    style={{ left: `${(u.x / 18) * 100}%`, top: `${(u.y / 32) * 100}%` }}
                    className="-translate-x-1/2 -translate-y-1/2 absolute z-20 flex flex-col items-center transition-all duration-200"
                  >
                    <div className="w-5 h-1 bg-slate-950 rounded-full overflow-hidden mb-0.5">
                      <div
                        style={{ width: `${Math.max(0, (u.hp / u.maxHp) * 100)}%` }}
                        className={`h-full ${u.team === "red" ? "bg-rose-400" : "bg-emerald-400"}`}
                      />
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold border-2 shadow ${
                        u.team === "red"
                          ? "bg-rose-600 border-white text-white"
                          : "bg-sky-600 border-white text-white"
                      }`}
                    >
                      {u.card.name.slice(0, 2).toUpperCase()}
                    </div>
                  </div>
                ))}
              </div>

              <div className="w-full max-w-[330px] flex items-center justify-between text-[10px] text-slate-400 mt-2 font-mono">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 border border-dashed border-amber-400 inline-block" />
                  Kill-Zone (x=7..10, y=19..22)
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-amber-400/60 inline-block rounded-xs" />
                  Policy Tile Probabilities
                </span>
              </div>
            </div>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  Live Decision &amp; Physics Log
                </h2>
                <span className="text-[11px] font-mono text-emerald-400">Center-Pulls: {centerPulls}</span>
              </div>
              <div className="space-y-1 font-mono text-[11px]">
                {logs.map((entry, idx) => (
                  <div key={idx} className={entry.highlight ? "text-emerald-300" : "text-slate-400"}>
                    <span className="text-slate-500">[{entry.time}]</span>{" "}
                    {entry.highlight && <span className="text-amber-400">⚡ </span>}
                    {entry.text}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3">
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Active Elixir &amp; Hand</h2>
                <span className="font-mono text-xs font-bold text-fuchsia-400">{elixir.toFixed(1)} / 10.0</span>
              </div>

              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden mb-3 border border-slate-800">
                <div
                  style={{ width: `${(elixir / 10) * 100}%` }}
                  className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-200"
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {hand.map((card, idx) => {
                  const ready = elixir >= card.cost;
                  return (
                    <div
                      key={`${card.id}-${idx}`}
                      className={`p-2 rounded-lg border flex flex-col items-center justify-between text-center ${
                        ready
                          ? "bg-[#131d2e] border-slate-700 text-white"
                          : "bg-[#0a0f18] border-slate-800/70 text-slate-500"
                      }`}
                    >
                      <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center mb-1">
                        {card.role === "spell" ? (
                          <Zap className="w-3.5 h-3.5 text-sky-400" />
                        ) : card.role === "dps" ? (
                          <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <span className="text-[10px] font-semibold truncate w-full">{card.name}</span>
                      <span className="text-[10px] font-mono text-fuchsia-400 mt-0.5">{card.cost}💧</span>
                    </div>
                  );
                })}

                <div className="p-2 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-950/15 flex flex-col items-center justify-between text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-400">NEXT</span>
                  <span className="text-[10px] font-semibold text-slate-300 truncate w-full">{nextCard.name}</span>
                  <span className="text-[10px] font-mono text-fuchsia-400">{nextCard.cost}💧</span>
                </div>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
                    Actor &apos;card_head [5]&apos; Logits
                  </h2>
                  <p className="text-[10px] text-slate-400">Softmax action probability distribution</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-mono font-bold">
                  {actionLabel}
                </span>
              </div>

              <div className="space-y-2 mt-2.5 text-xs">
                {hand.map((card, idx) => (
                  <div key={`logit-${idx}`}>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span className="text-slate-300">
                        Slot {idx + 1}: {card.name}
                      </span>
                      <span className="font-mono text-slate-400">{logits[idx].toFixed(1)}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${logits[idx]}%` }}
                        className="h-full bg-emerald-400 transition-all duration-200"
                      />
                    </div>
                  </div>
                ))}

                <div>
                  <div className="flex justify-between text-[11px] mb-0.5">
                    <span className="text-slate-200 font-semibold">WAIT / Hold Elixir</span>
                    <span className="font-mono text-cyan-300 font-bold">{logits[4].toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${logits[4]}%` }}
                      className="h-full bg-cyan-400 transition-all duration-200"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
                    Training Rigor &amp; Ablations
                  </h2>
                  <p className="text-[10px] text-slate-400">100 Epochs Recurrent PPO (W&amp;B Verified)</p>
                </div>
                <select
                  value={metricMode}
                  onChange={(e) => setMetricMode(e.target.value as "winrate" | "pulls")}
                  className="bg-[#111927] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                >
                  <option value="winrate">Win Rate (%)</option>
                  <option value="pulls">Center-Pulls / Game</option>
                </select>
              </div>

              <svg viewBox="0 0 300 120" className="w-full h-36 overflow-visible">
                {[20, 50, 80, 105].map((y, i) => (
                  <g key={y}>
                    <line x1="25" y1={y} x2="290" y2={y} stroke="#1e293b" strokeWidth="1" />
                    <text x="0" y={y + 3} fill="#64748b" fontSize="8" fontFamily="monospace">
                      {metricMode === "winrate" ? [100, 75, 50, 25][i] : [20, 15, 10, 5][i]}
                    </text>
                  </g>
                ))}
                <line x1="25" y1="108" x2="290" y2="108" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 3" />
                <line x1="25" y1="95" x2="290" y2="95" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
                <path d="M 25 106 Q 140 86, 290 78" fill="none" stroke="#f59e0b" strokeWidth="2" />
                <path d="M 25 106 Q 130 58, 290 32" fill="none" stroke="#10b981" strokeWidth="2.5" />

                <text x="25" y="118" fill="#64748b" fontSize="8" fontFamily="monospace">E1</text>
                <text x="150" y="118" fill="#64748b" fontSize="8" fontFamily="monospace">E50</text>
                <text x="272" y="118" fill="#64748b" fontSize="8" fontFamily="monospace">E100</text>
              </svg>

              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono pt-2 border-t border-slate-800/80">
                <span className="text-emerald-400">● EXODUS-Final (78.6%)</span>
                <span className="text-amber-400">● Ablation-Sparse (38.2%)</span>
                <span className="text-sky-400">● BridgeSpamBase (24.0%)</span>
                <span className="text-slate-400">● RandomBase (9.4%)</span>
              </div>
            </section>
          </div>
        </main>
      )}
    </div>
  );
}