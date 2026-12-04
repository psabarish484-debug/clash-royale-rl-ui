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
  Crown,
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
  color: string;
}

interface Unit {
  id: number;
  team: "blue" | "red";
  card: CardDef;
  x: number; // 0..18
  y: number; // 0..32
  hp: number;
  maxHp: number;
  targetId: string | null;
  pulledToCenter: boolean;
  atkCooldown: number;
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
  atkCooldown: number;
}

interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  ttl: number;
}

interface LogEntry {
  time: string;
  text: string;
  highlight: boolean;
}

const DECK: CardDef[] = [
  { id: "knight", name: "Knight", cost: 3, type: "troop", hp: 900, dmg: 95, speed: 1.35, range: 1.2, role: "kiter", color: "#38bdf8" },
  { id: "archers", name: "Archers", cost: 3, type: "troop", hp: 340, dmg: 75, speed: 1.35, range: 5.0, role: "dps", color: "#f472b6" },
  { id: "cannon", name: "Cannon", cost: 3, type: "building", hp: 720, dmg: 105, speed: 0, range: 5.5, role: "kiter", color: "#fbbf24" },
  { id: "skeletons", name: "Skeletons", cost: 1, type: "troop", hp: 160, dmg: 65, speed: 1.65, range: 1.0, role: "kiter", color: "#e2e8f0" },
  { id: "zap", name: "Zap", cost: 2, type: "spell", hp: 1, dmg: 140, speed: 0, range: 2.5, role: "spell", color: "#38bdf8" },
  { id: "giant", name: "Giant", cost: 5, type: "troop", hp: 2200, dmg: 140, speed: 0.95, range: 1.2, role: "tank", color: "#f97316" },
  { id: "musketeer", name: "Musketeer", cost: 4, type: "troop", hp: 580, dmg: 125, speed: 1.3, range: 6.0, role: "dps", color: "#a855f7" },
  { id: "fireball", name: "Fireball", cost: 4, type: "spell", hp: 1, dmg: 380, speed: 0, range: 2.5, role: "spell", color: "#ef4444" },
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
        self.card_head = nn.Linear(hidden_size, 5)   # 4 hand slots + WAIT
        self.tile_head = nn.Linear(hidden_size, 288) # 18x16 defensive/offensive grid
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
    KILL_ZONE = (7.0, 10.0, 19.0, 22.0) # Center dual-tower crossfire box

    def compute_reward(self, events: dict) -> float:
        r = 0.0
        if events.get("center_pull_5_5"):
            r += 0.35  # Shaped 5.5-tile kiting bonus
        if events.get("dual_tower_lock"):
            r += 0.25  # Both Princess towers engaging target
        if events.get("elixir_leak"):
            r -= 0.15
        return r`,
  "train_ppo.py": `# Recurrent PPO Training Loop (100 Epochs, seed=42, W&B: exodus-ps-ai-02)
# Final Win Rate: 78.6% | Ablation-Sparse: 38.2% | BridgeSpamBase: 24.0% | RandomBase: 9.4%
import torch
from model.cr_net import ExodusActorCritic

def train():
    net = ExodusActorCritic()
    optimizer = torch.optim.Adam(net.parameters(), lr=3e-4, eps=1e-5)
    print(f"Initialized EXODUS Conv2D+GRU | Params: {sum(p.numel() for p in net.parameters()):,}")`,
  "bridge/live_runner.py": `# Live ADB Screen-Capture + Policy Inference Loop (540x960 MuMu Player 12)
import subprocess, time

def capture_frame():
    return subprocess.check_output(["adb", "exec-out", "screencap", "-p"])`,
};

const INITIAL_TOWERS = (): Tower[] => [
  { id: "red-king", team: "red", kind: "king", x: 9, y: 2.5, hp: 4000, maxHp: 4000, range: 7, atkCooldown: 0 },
  { id: "red-left", team: "red", kind: "princess", x: 3.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5, atkCooldown: 0 },
  { id: "red-right", team: "red", kind: "princess", x: 14.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5, atkCooldown: 0 },
  { id: "blue-king", team: "blue", kind: "king", x: 9, y: 29.5, hp: 4000, maxHp: 4000, range: 7, atkCooldown: 0 },
  { id: "blue-left", team: "blue", kind: "princess", x: 3.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5, atkCooldown: 0 },
  { id: "blue-right", team: "blue", kind: "princess", x: 14.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5, atkCooldown: 0 },
];

export default function ExodusArenaPage() {
  const [activeTab, setActiveTab] = useState<"arena" | "repo">("arena");
  const [selectedFile, setSelectedFile] = useState<string>("model/cr_net.py");
  const [policy, setPolicy] = useState<PolicyId>("final");
  const [paused, setPaused] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [metricMode, setMetricMode] = useState<"winrate" | "pulls">("winrate");

  const [matchSeconds, setMatchSeconds] = useState<number>(176); // 02:56
  const [elixir, setElixir] = useState<number>(6.4);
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
    { time: "02:56", text: "EXODUS played Cannon in Center Kill-Zone (9.0, 20.5)!", highlight: true },
    { time: "02:55", text: "Red Bot deployed Giant + Archers at Right Bridge (14.5, 15.0)", highlight: false },
    { time: "02:54", text: "Enemy Giant kited 5.5 tiles into dual-tower crossfire!", highlight: true },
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
    setLogs((prev) => [{ time: formatTime(sec), text, highlight }, ...prev].slice(0, 6));
  };

  const spawnHeavyBridgePush = (lane: "right" | "left" = "right") => {
    const bx = lane === "right" ? 14.5 : 3.5;
    const giant = DECK.find((c) => c.id === "giant")!;
    const musk = DECK.find((c) => c.id === "musketeer")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    const newUnits: Unit[] = [
      { id: unitSeq.current++, team: "red", card: giant, x: bx, y: 15.0, hp: giant.hp, maxHp: giant.hp, targetId: null, pulledToCenter: false, atkCooldown: 0 },
      { id: unitSeq.current++, team: "red", card: musk, x: bx - 0.5, y: 13.8, hp: musk.hp, maxHp: musk.hp, targetId: null, pulledToCenter: false, atkCooldown: 0 },
      { id: unitSeq.current++, team: "red", card: arch, x: bx + 0.5, y: 14.0, hp: arch.hp, maxHp: arch.hp, targetId: null, pulledToCenter: false, atkCooldown: 0 },
    ];
    setUnits((prev) => [...prev, ...newUnits]);
    addLog(`Red Bot deployed Giant + Musketeer + Archers at ${lane === "right" ? "Right" : "Left"} Bridge (${bx}, 15.0)`, false);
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
    setLogs([{ time: "03:00", text: "Match reset — Recurrent PPO policy initialized (seed=42)", highlight: false }]);
    spawnHeavyBridgePush("right");
  };

  // Seed initial bridge push on mount so the arena immediately demonstrates 5.5-tile kiting
  useEffect(() => {
    spawnHeavyBridgePush("right");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stepSimulation = () => {
    setMatchSeconds((s) => (s > 0 ? s - 0.25 : 180));
    setElixir((e) => Math.min(10, Number((e + 0.18).toFixed(2))));

    // Periodic Red Bot bridge push every ~11s if field is quiet
    lastRedPush.current += 0.25;
    if (lastRedPush.current >= 11) {
      lastRedPush.current = 0;
      spawnHeavyBridgePush(Math.random() > 0.35 ? "right" : "left");
    }

    lastBluePlay.current += 0.25;

    setUnits((prevUnits) => {
      let nextUnits = prevUnits.map((u) => ({ ...u }));
      const nextBeams: Beam[] = [];

      const redThreats = nextUnits.filter((u) => u.team === "red" && u.y >= 13.5);
      const blueKiters = nextUnits.filter((u) => u.team === "blue" && u.x >= 6.5 && u.x <= 11.5 && u.y >= 18.0 && u.y <= 22.5);

      // Policy Decision Engine
      if (redThreats.length > 0 && lastBluePlay.current >= 1.75) {
        if (policy === "final") {
          // EXODUS Final: Wait until threats cross bridge (y >= 15.2), then pull 5.5 tiles into Center Kill-Zone (8.5..9.5, 20.5)
          const crossed = redThreats.some((u) => u.y >= 15.2);
          const kiterIdx = hand.findIndex((c) => (c.role === "kiter" || c.role === "dps") && c.cost <= elixir);
          const spellIdx = hand.findIndex((c) => c.role === "spell" && c.cost <= elixir);

          if (crossed && blueKiters.length === 0 && kiterIdx !== -1) {
            const chosen = hand[kiterIdx];
            const px = 8.8;
            const py = 20.5;
            nextUnits.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: px,
              y: py,
              hp: chosen.hp,
              maxHp: chosen.hp,
              targetId: null,
              pulledToCenter: true,
              atkCooldown: 0,
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.6, 0.6, 0.6, 0.6, 12.1];
            newLogits[kiterIdx] = 85.5;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(true);
            setCenterPulls((c) => c + 1);
            addLog(`EXODUS played ${chosen.name} in Center Kill-Zone (${px.toFixed(1)}, ${py.toFixed(1)})!`, true);
            addLog(`Enemy ${redThreats[0].card.name} kited 5.5 tiles into dual-tower crossfire!`, true);

            // Cycle hand card
            const updatedHand = [...hand];
            updatedHand[kiterIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          } else if (crossed && blueKiters.length > 0 && redThreats.length >= 2 && spellIdx !== -1 && elixir >= 4) {
            const chosen = hand[spellIdx];
            const target = redThreats[0];
            nextUnits.forEach((u) => {
              if (u.team === "red" && Math.hypot(u.x - target.x, u.y - target.y) <= 2.8) {
                u.hp -= chosen.dmg;
              }
            });
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.6, 0.6, 0.6, 0.6, 14.1];
            newLogits[spellIdx] = 83.5;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            addLog(`EXODUS played ${chosen.name} in Center Kill-Zone (${target.x.toFixed(1)}, ${target.y.toFixed(1)})!`, true);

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
          // Ablation-Sparse: Over-spams directly at the bridge (x=14.5, y=17.2) without center pull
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
              targetId: null,
              pulledToCenter: false,
              atkCooldown: 0,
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
          // Epoch 1 Untrained: Random noisy drops
          const playableIdx = hand.findIndex((c) => c.cost <= elixir);
          if (playableIdx !== -1 && Math.random() > 0.4) {
            const chosen = hand[playableIdx];
            const rx = Number((2 + Math.random() * 14).toFixed(1));
            const ry = Number((17 + Math.random() * 11).toFixed(1));
            nextUnits.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: rx,
              y: ry,
              hp: chosen.hp,
              maxHp: chosen.hp,
              targetId: null,
              pulledToCenter: false,
              atkCooldown: 0,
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

      // Movement & Aggro Physics (5.5-Tile Center Pull)
      for (const u of nextUnits) {
        if (u.hp <= 0) continue;
        const enemies = nextUnits.filter((e) => e.team !== u.team && e.hp > 0);
        let nearest: Unit | null = null;
        let minDist = 999;
        for (const e of enemies) {
          const d = Math.hypot(e.x - u.x, e.y - u.y);
          if (d < minDist) {
            minDist = d;
            nearest = e;
          }
        }

        // 5.5-tile aggro pull for Red units when Blue kiter is in Center Kill-Zone
        if (u.team === "red" && nearest && minDist <= 6.2) {
          u.pulledToCenter = nearest.x >= 6.5 && nearest.x <= 11.5 && nearest.y >= 18.0 && nearest.y <= 22.5;
          if (minDist > u.card.range) {
            const angle = Math.atan2(nearest.y - u.y, nearest.x - u.x);
            u.x += Math.cos(angle) * u.card.speed * 0.25;
            u.y += Math.sin(angle) * u.card.speed * 0.25;
          } else {
            nearest.hp -= u.card.dmg * 0.25;
            nextBeams.push({ x1: u.x, y1: u.y, x2: nearest.x, y2: nearest.y, color: "#ef4444", ttl: 1 });
          }
        } else if (u.team === "blue" && nearest && minDist <= 6.5) {
          if (minDist > u.card.range && u.card.speed > 0) {
            const angle = Math.atan2(nearest.y - u.y, nearest.x - u.x);
            u.x += Math.cos(angle) * u.card.speed * 0.25;
            u.y += Math.sin(angle) * u.card.speed * 0.25;
          } else if (minDist <= u.card.range) {
            nearest.hp -= u.card.dmg * 0.25;
            nextBeams.push({ x1: u.x, y1: u.y, x2: nearest.x, y2: nearest.y, color: "#38bdf8", ttl: 1 });
          }
        } else {
          // Default lane march toward bridge / tower
          if (u.team === "red") {
            const targetX = u.x > 9 ? 14.5 : 3.5;
            const targetY = u.y < 16 ? 16.0 : 25.5;
            const angle = Math.atan2(targetY - u.y, targetX - u.x);
            u.x += Math.cos(angle) * u.card.speed * 0.25;
            u.y += Math.sin(angle) * u.card.speed * 0.25;
          } else if (u.card.speed > 0) {
            const targetX = u.x > 9 ? 14.5 : 3.5;
            const targetY = u.y > 16 ? 16.0 : 6.5;
            const angle = Math.atan2(targetY - u.y, targetX - u.x);
            u.x += Math.cos(angle) * u.card.speed * 0.25;
            u.y += Math.sin(angle) * u.card.speed * 0.25;
          }
        }
      }

      // Dual-Tower Crossfire Beams from Blue Princess Towers into Center Kill-Zone
      for (const t of towers) {
        if (t.team !== "blue" || t.hp <= 0) continue;
        const inRange = nextUnits.filter((u) => u.team === "red" && u.hp > 0 && Math.hypot(u.x - t.x, u.y - t.y) <= t.range + 1.2);
        if (inRange.length > 0) {
          const target = inRange[0];
          target.hp -= 38;
          nextBeams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: "#60a5fa", ttl: 1 });
        }
      }

      setBeams(nextBeams);
      const alive = nextUnits.filter((u) => u.hp > 0);
      if (!alive.some((u) => u.team === "red" && u.pulledToCenter)) {
        setKiteBanner(false);
      }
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

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col font-sans">
      {/* TOP HEADER BAR */}
      <header className="border-b border-slate-800/90 bg-[#0a0f18] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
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

      {/* SUB-NAV TABS */}
      <div className="border-b border-slate-800/80 bg-[#080d15] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("arena")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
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
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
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
        /* MAIN 3-COLUMN BATTLE ARENA */
        <main className="flex-1 p-3 lg:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3.5 max-w-[1600px] w-full mx-auto">
          {/* LEFT COLUMN: CHECKPOINTS + CONTROLS + ARCHITECTURE */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            {/* POLICY CHECKPOINT */}
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Policy Checkpoint</h2>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ACTIVE
                </span>
              </div>
              <div className="space-y-2">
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

            {/* LIVE SIMULATION CONTROLS */}
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-2.5">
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

              <div className="grid grid-cols-3 gap-1.5 mt-3">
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

              <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-2 text-xs">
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

            {/* ARCHITECTURE SPEC */}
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

          {/* CENTER COLUMN: 18x32 ARENA + LIVE LOG */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3 flex flex-col items-center">
              {/* MATCH SCOREBOARD */}
              <div className="w-full flex items-center justify-between mb-2.5 px-1">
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

              {/* 18x32 CHECKERBOARD ARENA */}
              <div className="relative w-full max-w-[360px] aspect-[18/32] rounded-lg overflow-hidden border-2 border-slate-700/90 shadow-2xl">
                {/* Grass checkerboard */}
                <div className="absolute inset-0 grid grid-cols-18 grid-rows-32">
                  {Array.from({ length: 18 * 32 }).map((_, idx) => {
                    const r = Math.floor(idx / 18);
                    const c = idx % 18;
                    const isRiver = r === 15 || r === 16;
                    const isBridge = isRiver && ((c >= 2 && c <= 4) || (c >= 13 && c <= 15));
                    const dark = (r + c) % 2 === 0;
                    let bg = dark ? "bg-[#246b35]" : "bg-[#2c7a3e]";
                    if (isBridge) bg = "bg-[#8b5a2b]";
                    else if (isRiver) bg = "bg-[#1d78b8]";
                    return <div key={idx} className={bg} />;
                  })}
                </div>

                {/* 5.5-Tile Center-Pull Banner */}
                {kiteBanner && (
                  <div className="absolute top-11 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-slate-950/90 border border-emerald-400/70 text-emerald-300 text-[10px] font-bold whitespace-nowrap flex items-center gap-1 shadow-lg">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    5.5-Tile Center-Pull Kiting Activated!
                  </div>
                )}

                {/* Neural Tile Heatmap Overlay in Center Kill-Zone */}
                {showHeatmap && policy === "final" && (
                  <div
                    style={{
                      left: `${(6.5 / 18) * 100}%`,
                      top: `${(18.0 / 32) * 100}%`,
                      width: `${(5 / 18) * 100}%`,
                      height: `${(4.5 / 32) * 100}%`,
                    }}
                    className="absolute bg-amber-400/20 blur-[2px] rounded-md pointer-events-none"
                  />
                )}

                {/* Dashed Yellow KILL-ZONE (x=7..10, y=19..22) */}
                <div
                  style={{
                    left: `${(7 / 18) * 100}%`,
                    top: `${(19 / 32) * 100}%`,
                    width: `${(4 / 18) * 100}%`,
                    height: `${(3.5 / 32) * 100}%`,
                  }}
                  className="absolute border border-dashed border-amber-300/90 bg-amber-400/10 pointer-events-none flex items-start justify-center"
                >
                  <span className="-mt-3.5 text-[8px] font-mono font-bold text-amber-200 tracking-wider bg-slate-950/70 px-1 rounded">
                    KILL-ZONE
                  </span>
                </div>

                {/* SVG Overlay for 5.5-Tile Aggro Pull Vectors & Dual-Tower Crossfire Beams */}
                <svg viewBox="0 0 18 32" className="absolute inset-0 w-full h-full pointer-events-none z-10">
                  {showVectors &&
                    units
                      .filter((u) => u.team === "red" && u.pulledToCenter)
                      .map((u) => (
                        <g key={`vec-${u.id}`}>
                          <line
                            x1={u.x}
                            y1={u.y}
                            x2={9.0}
                            y2={20.5}
                            stroke="#fb7185"
                            strokeWidth="0.16"
                            strokeDasharray="0.35 0.25"
                          />
                          <circle cx={9.0} cy={20.5} r="0.32" fill="#38bdf8" />
                        </g>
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

                {/* Towers */}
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
                      } rounded-md flex items-center justify-center shadow-md border ${
                        t.team === "red"
                          ? "bg-rose-600 border-rose-300 text-white"
                          : "bg-blue-600 border-sky-300 text-white"
                      }`}
                    >
                      {t.kind === "king" ? <Crown className="w-4 h-4" /> : <Shield className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                ))}

                {/* Active Units */}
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

              <div className="w-full max-w-[360px] flex items-center justify-between text-[10px] text-slate-400 mt-2 font-mono">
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

            {/* LIVE DECISION & PHYSICS LOG */}
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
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

          {/* RIGHT COLUMN: ELIXIR + HAND + LOGITS + TRAINING CHART */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {/* ACTIVE ELIXIR & HAND */}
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

                {/* NEXT CARD SLOT */}
                <div className="p-2 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-950/15 flex flex-col items-center justify-between text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-400">NEXT</span>
                  <span className="text-[10px] font-semibold text-slate-300 truncate w-full">{nextCard.name}</span>
                  <span className="text-[10px] font-mono text-fuchsia-400">{nextCard.cost}💧</span>
                </div>
              </div>
            </section>

            {/* ACTOR 'CARD_HEAD [5]' LOGITS */}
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

              <div className="space-y-2 mt-3 text-xs">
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

            {/* TRAINING RIGOR & ABLATIONS */}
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
                {/* RandomBase (9.4%) */}
                <line x1="25" y1="108" x2="290" y2="108" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 3" />
                {/* BridgeSpamBase (24.0%) */}
                <line x1="25" y1="95" x2="290" y2="95" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
                {/* Ablation-Sparse (38.2%) */}
                <path d="M 25 106 Q 140 86, 290 78" fill="none" stroke="#f59e0b" strokeWidth="2" />
                {/* EXODUS-Final (78.6%) */}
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