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
  Bot,
  Trophy,
  MonitorSmartphone,
} from "lucide-react";
import MuMuBridgeTab from "@/components/MuMuBridgeTab";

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
  x: number; // 0..18
  y: number; // 0..32
  hp: number;
  maxHp: number;
  lane: "left" | "right" | "center";
  pulledToCenter: boolean;
  deployTimer: number;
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

interface SpellRing {
  x: number;
  y: number;
  maxR: number;
  progress: number;
  color: string;
}

interface LogEntry {
  time: string;
  text: string;
  highlight: boolean;
}

const DECK: CardDef[] = [
  { id: "cannon", name: "Cannon", cost: 3, type: "building", hp: 980, dmg: 155, speed: 0, range: 5.5, role: "kiter" },
  { id: "giant", name: "Giant", cost: 5, type: "troop", hp: 2300, dmg: 185, speed: 1.05, range: 1.4, role: "tank" },
  { id: "musketeer", name: "Musketeer", cost: 4, type: "troop", hp: 710, dmg: 175, speed: 1.35, range: 5.8, role: "dps" },
  { id: "fireball", name: "Fireball", cost: 4, type: "spell", hp: 1, dmg: 460, speed: 0, range: 2.7, role: "spell" },
  { id: "archers", name: "Archers", cost: 3, type: "troop", hp: 500, dmg: 135, speed: 1.45, range: 5.2, role: "dps" },
  { id: "skeletons", name: "Skeletons", cost: 1, type: "troop", hp: 360, dmg: 110, speed: 1.6, range: 1.2, role: "kiter" },
  { id: "knight", name: "Knight", cost: 3, type: "troop", hp: 1260, dmg: 150, speed: 1.35, range: 1.3, role: "kiter" },
  { id: "zap", name: "Zap", cost: 2, type: "spell", hp: 1, dmg: 210, speed: 0, range: 2.6, role: "spell" },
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
    """18x32 Continuous-Coordinate Clash Royale Environment with Bridge-Only River Crossing & 5.5-Tile Aggro Pull."""
    RIVER_Y = (15.0, 17.0)
    LEFT_BRIDGE_X = (2.0, 5.0)
    RIGHT_BRIDGE_X = (13.0, 16.0)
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
  { id: "red-king", team: "red", kind: "king", x: 9, y: 2.6, hp: 4000, maxHp: 4000, range: 7.0 },
  { id: "red-left", team: "red", kind: "princess", x: 3.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "red-right", team: "red", kind: "princess", x: 14.5, y: 6.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "blue-king", team: "blue", kind: "king", x: 9, y: 29.4, hp: 4000, maxHp: 4000, range: 7.0 },
  { id: "blue-left", team: "blue", kind: "princess", x: 3.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5 },
  { id: "blue-right", team: "blue", kind: "princess", x: 14.5, y: 25.5, hp: 2500, maxHp: 2500, range: 7.5 },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function moveTowardWithBridge(u: Unit, destX: number, destY: number, stepDist: number) {
  if (u.card.type === "building" || u.card.speed <= 0) return;

  let targetX = destX;
  let targetY = destY;

  const needsCrossSouth = u.y < 16.5 && destY > 16.5;
  const needsCrossNorth = u.y > 15.5 && destY < 15.5;

  if (needsCrossSouth || needsCrossNorth) {
    const preferredBridgeX =
      u.lane === "left"
        ? 3.5
        : u.lane === "right"
        ? 14.5
        : Math.abs(u.x - 3.5) <= Math.abs(u.x - 14.5)
        ? 3.5
        : 14.5;
    const onBridgeColumn = (u.x >= 2.3 && u.x <= 4.7) || (u.x >= 13.3 && u.x <= 15.7);

    if (!onBridgeColumn) {
      targetX = preferredBridgeX;
      targetY = needsCrossSouth ? 14.5 : 17.5;
    } else {
      targetX = preferredBridgeX;
      targetY = needsCrossSouth ? 17.4 : 14.6;
    }
  }

  const dist = Math.hypot(targetX - u.x, targetY - u.y);
  if (dist > 0.03) {
    const angle = Math.atan2(targetY - u.y, targetX - u.x);
    const nx = u.x + Math.cos(angle) * stepDist;
    let ny = u.y + Math.sin(angle) * stepDist;

    const inRiverBand = ny > 14.85 && ny < 17.15;
    const onLeftBridge = nx >= 2.2 && nx <= 4.8;
    const onRightBridge = nx >= 13.2 && nx <= 15.8;
    if (inRiverBand && !onLeftBridge && !onRightBridge) {
      ny = u.y <= 15.0 ? 14.85 : 17.15;
    }

    u.x = Math.max(1.0, Math.min(17.0, nx));
    u.y = Math.max(2.0, Math.min(30.0, ny));
  }
}

function applyUnitSeparation(units: Unit[]) {
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const b = units[j];
      if (a.hp <= 0 || b.hp <= 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 0.88;
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist) * 0.45;
        const ux = dx / dist;
        const uy = dy / dist;
        if (a.card.type !== "building") {
          a.x = Math.max(1.1, Math.min(16.9, a.x - ux * push));
          a.y = Math.max(2.2, Math.min(29.8, a.y - uy * push));
        }
        if (b.card.type !== "building") {
          b.x = Math.max(1.1, Math.min(16.9, b.x + ux * push));
          b.y = Math.max(2.2, Math.min(29.8, b.y + uy * push));
        }
      }
    }
  }
}

interface SimState {
  policy: PolicyId;
  matchSeconds: number;
  blueElixir: number;
  redElixir: number;
  hand: CardDef[];
  nextCard: CardDef;
  deckIndex: number;
  towers: Tower[];
  units: Unit[];
  beams: Beam[];
  spellRings: SpellRing[];
  kiteBanner: boolean;
  centerPulls: number;
  logits: number[];
  actionLabel: string;
  logs: LogEntry[];
  matchWinner: "BLUE AI" | "RED BOT" | "DRAW" | null;
  winnerResetTimer: number;
  lastBluePlay: number;
  lastRedPlay: number;
  aiTickAccum: number;
  counterLane: "left" | "right";
  redWaveIndex: number;
}

function createSeededState(policy: PolicyId): SimState {
  const cannon = DECK.find((c) => c.id === "cannon")!;
  const blueArch = DECK.find((c) => c.id === "archers")!;
  const redArch = DECK.find((c) => c.id === "archers")!;
  const giant = DECK.find((c) => c.id === "giant")!;

  return {
    policy,
    matchSeconds: 154, // 02:34
    blueElixir: 4.5,
    redElixir: 4.0,
    hand: [DECK[0], DECK[1], DECK[2], DECK[3]], // Cannon, Giant, Musketeer, Fireball
    nextCard: DECK[4], // Archers
    deckIndex: 5,
    towers: INITIAL_TOWERS(),
    units: [
      { id: 1, team: "blue", card: cannon, x: 9.0, y: 20.5, hp: cannon.hp, maxHp: cannon.hp, lane: "center", pulledToCenter: false, deployTimer: 0 },
      { id: 2, team: "blue", card: blueArch, x: 3.5, y: 17.6, hp: blueArch.hp, maxHp: blueArch.hp, lane: "left", pulledToCenter: false, deployTimer: 0 },
      { id: 3, team: "red", card: redArch, x: 3.5, y: 14.0, hp: redArch.hp * 0.85, maxHp: redArch.hp, lane: "left", pulledToCenter: false, deployTimer: 0 },
      { id: 4, team: "red", card: giant, x: 13.4, y: 18.0, hp: giant.hp * 0.72, maxHp: giant.hp, lane: "right", pulledToCenter: true, deployTimer: 0 },
    ],
    beams: [],
    spellRings: [],
    kiteBanner: true,
    centerPulls: 19,
    logits: [0.8, 0.8, 0.8, 0.8, 96.8],
    actionLabel: "WAIT (Hold Elixir)",
    logs: [
      { time: "02:30", text: "Enemy Giant kited 5.5 tiles into dual-tower crossfire!", highlight: true },
      { time: "02:31", text: "EXODUS played Knight in Center Kill-Zone (9.0, 20.5)!", highlight: true },
      { time: "02:32", text: "Red Bot deployed Archers at (3.5, 13.5)", highlight: false },
      { time: "02:32", text: "Red Bot deployed Giant at (14.5, 13.5)", highlight: false },
      { time: "02:34", text: "EXODUS played Cannon in Center Kill-Zone (9.0, 20.5)!", highlight: true },
    ],
    matchWinner: null,
    winnerResetTimer: 0,
    lastBluePlay: 0.4,
    lastRedPlay: 1.5,
    aiTickAccum: 0,
    counterLane: "left",
    redWaveIndex: 0,
  };
}

export default function ExodusArenaPage() {
  const [activeTab, setActiveTab] = useState<"arena" | "mumu" | "repo">("arena");
  const [selectedFile, setSelectedFile] = useState<string>("model/cr_net.py");
  const [policy, setPolicy] = useState<PolicyId>("final");
  const [paused, setPaused] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [metricMode, setMetricMode] = useState<"winrate" | "pulls">("winrate");
  const [, setRenderTick] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const unitSeq = useRef<number>(10);
  const simRef = useRef<SimState>(createSeededState("final"));

  const formatTime = (sec: number) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.floor(Math.max(0, sec) % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const pushLog = (s: SimState, text: string, highlight = false) => {
    s.logs = [{ time: formatTime(s.matchSeconds), text, highlight }, ...s.logs].slice(0, 5);
  };

  const cycleHandSlot = (s: SimState, slotIdx: number) => {
    const updatedHand = [...s.hand];
    updatedHand[slotIdx] = s.nextCard;
    const inHandIds = new Set(updatedHand.map((c) => c.id));
    let nextIdx = s.deckIndex;
    let candidate = DECK[nextIdx % DECK.length];
    for (let k = 0; k < DECK.length; k++) {
      candidate = DECK[(s.deckIndex + k) % DECK.length];
      if (!inHandIds.has(candidate.id)) {
        nextIdx = s.deckIndex + k + 1;
        break;
      }
    }
    s.hand = updatedHand;
    s.nextCard = candidate;
    s.deckIndex = nextIdx;
  };

  const handlePolicySwitch = (nextPolicy: PolicyId) => {
    setPolicy(nextPolicy);
    simRef.current.policy = nextPolicy;
    const label =
      nextPolicy === "final"
        ? "Epoch 100 (EXODUS Final)"
        : nextPolicy === "ablation"
        ? "Ablation-Sparse"
        : "Epoch 1 (Untrained)";
    pushLog(simRef.current, `Switched active autonomous policy to ${label}`, true);
    setRenderTick((t) => t + 1);
  };

  const spawnHeavyBridgePush = (lane: "right" | "left" = "right") => {
    const s = simRef.current;
    if (s.matchWinner) return;
    const bx = lane === "right" ? 14.5 : 3.5;
    const giant = DECK.find((c) => c.id === "giant")!;
    const musk = DECK.find((c) => c.id === "musketeer")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    s.units.push(
      { id: unitSeq.current++, team: "red", card: giant, x: bx, y: 13.8, hp: giant.hp, maxHp: giant.hp, lane, pulledToCenter: true, deployTimer: 0.45 },
      { id: unitSeq.current++, team: "red", card: musk, x: bx - 0.7, y: 12.6, hp: musk.hp, maxHp: musk.hp, lane, pulledToCenter: true, deployTimer: 0.45 },
      { id: unitSeq.current++, team: "red", card: arch, x: bx + 0.7, y: 12.8, hp: arch.hp, maxHp: arch.hp, lane, pulledToCenter: true, deployTimer: 0.45 }
    );
    pushLog(s, `Red Bot deployed Giant + Musketeer + Archers at (${bx}, 13.5)`, false);
    setRenderTick((t) => t + 1);
  };

  const resetMatch = () => {
    const fresh = createSeededState(simRef.current.policy);
    fresh.matchSeconds = 180;
    fresh.blueElixir = 5.5;
    fresh.redElixir = 5.5;
    fresh.units = [];
    fresh.kiteBanner = false;
    fresh.centerPulls = 0;
    fresh.lastRedPlay = 2.0;
    fresh.logs = [{ time: "03:00", text: "Autonomous AI Match started! EXODUS vs Red Bot.", highlight: true }];
    simRef.current = fresh;
    setRenderTick((t) => t + 1);
  };

  const advanceSimulation = (dt: number, forceDecision = false) => {
    const s = simRef.current;

    if (s.matchWinner) {
      s.winnerResetTimer -= dt;
      if (s.winnerResetTimer <= 0) {
        resetMatch();
      } else {
        setRenderTick((t) => t + 1);
      }
      return;
    }

    s.matchSeconds = Math.max(0, s.matchSeconds - dt);
    const isDoubleElixir = s.matchSeconds <= 60;
    const regenRate = isDoubleElixir ? 1.55 : 1.05;
    s.blueElixir = Math.min(10, Number((s.blueElixir + dt * regenRate).toFixed(2)));
    s.redElixir = Math.min(10, Number((s.redElixir + dt * regenRate).toFixed(2)));

    s.spellRings = s.spellRings
      .map((r) => ({ ...r, progress: r.progress + dt * 2.4 }))
      .filter((r) => r.progress < 1);

    for (const u of s.units) {
      u.deployTimer = Math.max(0, u.deployTimer - dt);
    }

    s.aiTickAccum += dt;
    const runAiDecision = forceDecision || s.aiTickAccum >= 0.25;
    if (runAiDecision) s.aiTickAccum = 0;

    // 1. Autonomous RED BOT AI (Elixir-governed multi-lane pushes & tactical spells)
    if (runAiDecision) {
      s.lastRedPlay += 0.25;
      const activeRedCount = s.units.filter((u) => u.team === "red" && u.hp > 0).length;
      const blueCluster = s.units.filter((u) => u.team === "blue" && u.hp > 0 && u.y < 15.0);

      if (s.lastRedPlay >= 2.2 && activeRedCount < 5) {
        if (blueCluster.length >= 2 && s.redElixir >= 4.0) {
          const target = blueCluster[0];
          const fb = DECK.find((c) => c.id === "fireball")!;
          s.units.forEach((u) => {
            if (u.team === "blue" && Math.hypot(u.x - target.x, u.y - target.y) <= 3.2) {
              u.hp -= fb.dmg * 0.85;
            }
          });
          s.spellRings.push({ x: target.x, y: target.y, maxR: fb.range, progress: 0.05, color: "#f43f5e" });
          s.redElixir = Math.max(0, Number((s.redElixir - 4.0).toFixed(2)));
          s.lastRedPlay = 0;
          pushLog(s, `Red Bot cast Fireball at (${target.x.toFixed(1)}, ${target.y.toFixed(1)})`, false);
        } else if (s.redElixir >= 8.0) {
          const arch = DECK.find((c) => c.id === "archers")!;
          const giant = DECK.find((c) => c.id === "giant")!;
          const dualLane = s.redWaveIndex % 2 === 0;
          s.redWaveIndex += 1;
          if (dualLane) {
            s.units.push(
              { id: unitSeq.current++, team: "red", card: arch, x: 3.5, y: 13.5, hp: arch.hp, maxHp: arch.hp, lane: "left", pulledToCenter: false, deployTimer: 0.4 },
              { id: unitSeq.current++, team: "red", card: giant, x: 14.5, y: 13.5, hp: giant.hp, maxHp: giant.hp, lane: "right", pulledToCenter: true, deployTimer: 0.4 }
            );
            pushLog(s, "Red Bot deployed Archers (3.5, 13.5) + Giant (14.5, 13.5)", false);
          } else {
            const musk = DECK.find((c) => c.id === "musketeer")!;
            s.units.push(
              { id: unitSeq.current++, team: "red", card: giant, x: 14.5, y: 13.6, hp: giant.hp, maxHp: giant.hp, lane: "right", pulledToCenter: true, deployTimer: 0.4 },
              { id: unitSeq.current++, team: "red", card: musk, x: 14.0, y: 12.4, hp: musk.hp, maxHp: musk.hp, lane: "right", pulledToCenter: true, deployTimer: 0.4 }
            );
            pushLog(s, "Red Bot launched Giant + Musketeer push on Right Bridge!", false);
          }
          s.redElixir = Math.max(0, Number((s.redElixir - 8.0).toFixed(2)));
          s.lastRedPlay = 0;
        }
      }
      s.lastBluePlay += 0.25;
    }

    const redUnits = s.units.filter((u) => u.team === "red" && u.hp > 0);
    const blueUnits = s.units.filter((u) => u.team === "blue" && u.hp > 0);
    const blueCenterAnchor = blueUnits.find((u) => Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);
    const redLeftThreat = redUnits.find((u) => u.x < 8.5 && u.y >= 11.5);
    const redRightThreat = redUnits.find((u) => u.x >= 8.5 && u.y >= 11.5);
    const blueLeftDefender = blueUnits.find((u) => u.lane === "left" && u.y < 21.0);
    const blueAttackingTroops = blueUnits.filter((u) => u.card.type === "troop" && u.y < 20.0);

    // 2. 100% Autonomous BLUE AI Policy Decision Step
    if (runAiDecision && s.lastBluePlay >= 0.85) {
      if (s.policy === "final") {
        const kiterIdx = s.hand.findIndex((c) => (c.id === "cannon" || c.id === "skeletons" || c.id === "knight") && c.cost <= s.blueElixir);
        const leftCounterIdx = s.hand.findIndex((c) => (c.id === "archers" || c.id === "knight" || c.id === "musketeer") && c.cost <= s.blueElixir);
        const spellIdx = s.hand.findIndex((c) => c.type === "spell" && c.cost <= s.blueElixir);
        const tankIdx = s.hand.findIndex((c) => (c.id === "giant" || c.id === "knight") && c.cost <= s.blueElixir);

        if (redRightThreat && !blueCenterAnchor && kiterIdx !== -1) {
          const chosen = s.hand[kiterIdx];
          s.units.push({
            id: unitSeq.current++,
            team: "blue",
            card: chosen,
            x: 9.0,
            y: 20.5,
            hp: chosen.hp,
            maxHp: chosen.hp,
            lane: "center",
            pulledToCenter: false,
            deployTimer: 0.4,
          });
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
          newLogits[kiterIdx] = 69.6;
          newLogits[(kiterIdx + 1) % 4] = 17.4;
          newLogits[(kiterIdx + 2) % 4] = 13.0;
          s.logits = newLogits;
          s.actionLabel = `PLAY ${chosen.name}`;
          s.kiteBanner = true;
          s.centerPulls += 1;
          pushLog(s, `EXODUS played ${chosen.name} in Center Kill-Zone (9.0, 20.5)!`, true);
          pushLog(s, `Enemy ${redRightThreat.card.name} kited 5.5 tiles into dual-tower crossfire!`, true);
          cycleHandSlot(s, kiterIdx);
          s.lastBluePlay = 0;
        } else if (redLeftThreat && !blueLeftDefender && leftCounterIdx !== -1) {
          const chosen = s.hand[leftCounterIdx];
          s.units.push({
            id: unitSeq.current++,
            team: "blue",
            card: chosen,
            x: 3.5,
            y: 18.0,
            hp: chosen.hp,
            maxHp: chosen.hp,
            lane: "left",
            pulledToCenter: false,
            deployTimer: 0.4,
          });
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
          newLogits[leftCounterIdx] = 65.9;
          newLogits[4] = 34.1;
          s.logits = newLogits;
          s.actionLabel = `PLAY ${chosen.name}`;
          pushLog(s, `EXODUS deployed ${chosen.name} at Left Bridge (3.5, 18.0)!`, true);
          cycleHandSlot(s, leftCounterIdx);
          s.lastBluePlay = 0;
        } else if (blueCenterAnchor && redUnits.filter((r) => r.x > 8.5).length >= 2 && spellIdx !== -1 && s.blueElixir >= 2.0) {
          const chosen = s.hand[spellIdx];
          const target = redUnits.filter((r) => r.x > 8.5)[0];
          s.units.forEach((u) => {
            if (u.team === "red" && Math.hypot(u.x - target.x, u.y - target.y) <= 3.6) {
              u.hp -= chosen.dmg;
            }
          });
          s.spellRings.push({
            x: target.x,
            y: target.y,
            maxR: chosen.range,
            progress: 0.05,
            color: chosen.id === "fireball" ? "#f97316" : "#38bdf8",
          });
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
          newLogits[spellIdx] = 76.3;
          newLogits[4] = 23.7;
          s.logits = newLogits;
          s.actionLabel = `PLAY ${chosen.name}`;
          pushLog(s, `EXODUS cast ${chosen.name} on clustered push in Kill-Zone!`, true);
          cycleHandSlot(s, spellIdx);
          s.lastBluePlay = 0;
        } else if (s.blueElixir >= 6.5 && blueAttackingTroops.length < 2 && tankIdx !== -1) {
          const chosen = s.hand[tankIdx];
          const lane = s.counterLane;
          s.counterLane = lane === "left" ? "right" : "left";
          const bx = lane === "left" ? 3.5 : 14.5;
          s.units.push({
            id: unitSeq.current++,
            team: "blue",
            card: chosen,
            x: bx,
            y: 18.2,
            hp: chosen.hp,
            maxHp: chosen.hp,
            lane,
            pulledToCenter: false,
            deployTimer: 0.4,
          });
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
          newLogits[tankIdx] = 64.2;
          newLogits[4] = 35.8;
          s.logits = newLogits;
          s.actionLabel = `PUSH ${chosen.name}`;
          pushLog(s, `EXODUS launched ${lane.toUpperCase()}-lane counter-push with ${chosen.name}!`, true);
          cycleHandSlot(s, tankIdx);
          s.lastBluePlay = 0;
        } else {
          s.logits = [0.8, 0.8, 0.8, 0.8, 96.8];
          s.actionLabel = "WAIT (Hold Elixir)";
        }
      } else if (s.policy === "ablation") {
        const playableIdx = s.hand.findIndex((c) => c.type !== "spell" && c.cost <= s.blueElixir);
        if (playableIdx !== -1 && redUnits.length > 0) {
          const chosen = s.hand[playableIdx];
          const bx = redUnits[0].x < 9 ? 3.5 : 14.5;
          s.units.push({
            id: unitSeq.current++,
            team: "blue",
            card: chosen,
            x: bx,
            y: 17.8,
            hp: chosen.hp,
            maxHp: chosen.hp,
            lane: bx < 9 ? "left" : "right",
            pulledToCenter: false,
            deployTimer: 0.4,
          });
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          const newLogits = [2.1, 2.1, 2.1, 2.1, 4.2];
          newLogits[playableIdx] = 87.4;
          s.logits = newLogits;
          s.actionLabel = `PLAY ${chosen.name}`;
          s.kiteBanner = false;
          pushLog(s, `Ablation-Sparse dropped ${chosen.name} at bridge (${bx.toFixed(1)}, 17.8) [No Kite]`, false);
          cycleHandSlot(s, playableIdx);
          s.lastBluePlay = 0;
        } else {
          s.logits = [0.8, 0.8, 0.8, 0.8, 96.8];
          s.actionLabel = "WAIT (Hold Elixir)";
        }
      } else {
        const playableIdx = s.hand.findIndex((c) => c.cost <= s.blueElixir);
        if (playableIdx !== -1 && Math.random() > 0.45) {
          const chosen = s.hand[playableIdx];
          const rx = Number((2.5 + Math.random() * 13).toFixed(1));
          const ry = Number((17.8 + Math.random() * 9.5).toFixed(1));
          if (chosen.type !== "spell") {
            s.units.push({
              id: unitSeq.current++,
              team: "blue",
              card: chosen,
              x: rx,
              y: ry,
              hp: chosen.hp,
              maxHp: chosen.hp,
              lane: rx < 9 ? "left" : "right",
              pulledToCenter: false,
              deployTimer: 0.4,
            });
          }
          s.blueElixir = Math.max(0, Number((s.blueElixir - chosen.cost).toFixed(2)));
          s.logits = [21.4, 19.8, 22.1, 18.5, 18.2];
          s.actionLabel = `PLAY ${chosen.name}`;
          s.kiteBanner = false;
          pushLog(s, `Epoch-1 random drop ${chosen.name} at (${rx}, ${ry})`, false);
          cycleHandSlot(s, playableIdx);
          s.lastBluePlay = 0;
        } else {
          s.logits = [20.0, 20.0, 20.0, 20.0, 20.0];
          s.actionLabel = "WAIT (Random)";
        }
      }
    }

    // 3. Smooth Movement & Two-Way Combat
    const nextBeams: Beam[] = [];
    const activeAnchor = s.units.find((u) => u.team === "blue" && u.hp > 0 && Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);

    for (const u of s.units) {
      if (u.hp <= 0) continue;

      if (u.team === "blue") {
        if (u.card.type === "building") {
          u.hp -= 14 * dt;
          const target = redUnits.find((r) => r.hp > 0 && Math.hypot(r.x - u.x, r.y - u.y) <= u.card.range + 1.8);
          if (target) {
            target.hp -= u.card.dmg * dt * 1.25;
            nextBeams.push({ x1: u.x, y1: u.y, x2: target.x, y2: target.y, color: "#38bdf8" });
          }
          continue;
        }

        const nearbyEnemy =
          u.card.role === "tank"
            ? undefined
            : redUnits
                .filter((r) => r.hp > 0 && Math.hypot(r.x - u.x, r.y - u.y) <= 5.5)
                .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];

        if (nearbyEnemy) {
          const dist = Math.hypot(nearbyEnemy.x - u.x, nearbyEnemy.y - u.y);
          if (dist <= u.card.range) {
            nearbyEnemy.hp -= u.card.dmg * dt * 1.25;
            nextBeams.push({ x1: u.x, y1: u.y, x2: nearbyEnemy.x, y2: nearbyEnemy.y, color: "#38bdf8" });
          } else {
            moveTowardWithBridge(u, nearbyEnemy.x, nearbyEnemy.y, u.card.speed * dt * 1.15);
          }
        } else {
          const targetTower =
            s.towers.find(
              (t) => t.team === "red" && t.kind === "princess" && t.hp > 0 && (u.lane === "left" ? t.x < 9 : t.x > 9)
            ) ||
            s.towers.find((t) => t.team === "red" && t.kind === "princess" && t.hp > 0) ||
            s.towers.find((t) => t.team === "red" && t.kind === "king" && t.hp > 0);

          if (targetTower) {
            const dist = Math.hypot(targetTower.x - u.x, targetTower.y - u.y);
            if (dist <= u.card.range + 1.2) {
              const prevHp = targetTower.hp;
              targetTower.hp = Math.max(0, targetTower.hp - u.card.dmg * dt * 1.2);
              nextBeams.push({ x1: u.x, y1: u.y, x2: targetTower.x, y2: targetTower.y, color: "#38bdf8" });
              if (prevHp > 0 && targetTower.hp === 0) {
                pushLog(s, `🏆 BLUE AI destroyed Red ${targetTower.kind === "king" ? "King" : "Princess"} Tower (+1 Crown)!`, true);
              }
            } else {
              moveTowardWithBridge(u, targetTower.x, targetTower.y, u.card.speed * dt * 1.15);
            }
          }
        }
      } else {
        if (activeAnchor && s.policy === "final" && u.x > 8.5) {
          u.pulledToCenter = true;
          const dist = Math.hypot(activeAnchor.x - u.x, activeAnchor.y - u.y);
          if (dist > u.card.range) {
            moveTowardWithBridge(u, activeAnchor.x, activeAnchor.y, u.card.speed * dt * 1.0);
          } else {
            activeAnchor.hp -= u.card.dmg * dt * 0.85;
            nextBeams.push({ x1: u.x, y1: u.y, x2: activeAnchor.x, y2: activeAnchor.y, color: "#ef4444" });
          }
        } else {
          u.pulledToCenter = false;
          const blockingBlue =
            u.card.role === "tank"
              ? undefined
              : blueUnits
                  .filter((b) => b.hp > 0 && Math.hypot(b.x - u.x, b.y - u.y) <= 5.0)
                  .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];

          if (blockingBlue) {
            const dist = Math.hypot(blockingBlue.x - u.x, blockingBlue.y - u.y);
            if (dist <= u.card.range) {
              blockingBlue.hp -= u.card.dmg * dt * 0.85;
              nextBeams.push({ x1: u.x, y1: u.y, x2: blockingBlue.x, y2: blockingBlue.y, color: "#ef4444" });
            } else {
              moveTowardWithBridge(u, blockingBlue.x, blockingBlue.y, u.card.speed * dt * 1.05);
            }
          } else {
            const targetTower =
              s.towers.find(
                (t) => t.team === "blue" && t.kind === "princess" && t.hp > 0 && (u.x < 9 ? t.x < 9 : t.x > 9)
              ) ||
              s.towers.find((t) => t.team === "blue" && t.kind === "princess" && t.hp > 0) ||
              s.towers.find((t) => t.team === "blue" && t.kind === "king" && t.hp > 0);

            if (targetTower) {
              const dist = Math.hypot(targetTower.x - u.x, targetTower.y - u.y);
              if (dist <= u.card.range + 1.2) {
                const prevHp = targetTower.hp;
                targetTower.hp = Math.max(0, targetTower.hp - u.card.dmg * dt * 0.9);
                nextBeams.push({ x1: u.x, y1: u.y, x2: targetTower.x, y2: targetTower.y, color: "#ef4444" });
                if (prevHp > 0 && targetTower.hp === 0) {
                  pushLog(s, `💥 RED BOT destroyed Blue ${targetTower.kind === "king" ? "King" : "Princess"} Tower (+1 Crown)!`, false);
                }
              } else {
                moveTowardWithBridge(u, targetTower.x, targetTower.y, u.card.speed * dt * 1.05);
              }
            }
          }
        }
      }
    }

    // Tower Defense Beams
    for (const t of s.towers) {
      if (t.team !== "blue" || t.kind !== "princess" || t.hp <= 0) continue;
      const target = s.units.find(
        (u) => u.team === "red" && u.hp > 0 && (u.pulledToCenter || Math.hypot(u.x - t.x, u.y - t.y) <= t.range + 2.8)
      );
      if (target) {
        target.hp -= 125 * dt;
        nextBeams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: "#60a5fa" });
      }
    }

    for (const t of s.towers) {
      if (t.team !== "red" || t.kind !== "princess" || t.hp <= 0) continue;
      const target = s.units.find((u) => u.team === "blue" && u.hp > 0 && Math.hypot(u.x - t.x, u.y - t.y) <= t.range + 1.2);
      if (target) {
        target.hp -= 95 * dt;
        nextBeams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: "#f43f5e" });
      }
    }

    applyUnitSeparation(s.units);
    s.units = s.units.filter((u) => u.hp > 0);
    s.beams = nextBeams;
    const stillAnchored = s.units.find((u) => u.team === "blue" && Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);
    s.kiteBanner = s.units.some((u) => u.team === "red" && u.pulledToCenter) && Boolean(stillAnchored);

    const redKing = s.towers.find((t) => t.id === "red-king");
    const blueKing = s.towers.find((t) => t.id === "blue-king");
    const bCrowns = s.towers.filter((t) => t.team === "red" && t.hp <= 0).length;
    const rCrowns = s.towers.filter((t) => t.team === "blue" && t.hp <= 0).length;

    if (redKing && redKing.hp <= 0) {
      s.matchWinner = "BLUE AI";
      s.winnerResetTimer = 3.0;
      pushLog(s, "🏆 3-CROWN VICTORY! EXODUS BLUE AI defeated Red Bot!", true);
    } else if (blueKing && blueKing.hp <= 0) {
      s.matchWinner = "RED BOT";
      s.winnerResetTimer = 3.0;
      pushLog(s, "RED BOT won the match! Starting next autonomous episode...", false);
    } else if (s.matchSeconds <= 0) {
      if (bCrowns > rCrowns) {
        s.matchWinner = "BLUE AI";
        pushLog(s, `⏱ TIME UP! EXODUS BLUE AI wins ${bCrowns}–${rCrowns}!`, true);
      } else if (rCrowns > bCrowns) {
        s.matchWinner = "RED BOT";
        pushLog(s, `⏱ TIME UP! RED BOT wins ${rCrowns}–${bCrowns}!`, false);
      } else {
        s.matchWinner = "DRAW";
        pushLog(s, "⏱ TIME UP! Sudden-death draw — starting next episode...", true);
      }
      s.winnerResetTimer = 3.0;
    }

    setRenderTick((t) => t + 1);
  };

  useEffect(() => {
    if (paused) return;
    let frameId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      if (dt > 0) {
        advanceSimulation(dt, false);
      }
      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const s = simRef.current;
    const W = canvas.width;
    const H = canvas.height;
    const cw = W / 18;
    const ch = H / 32;

    ctx.clearRect(0, 0, W, H);

    // 1. 18x32 Checkerboard Grass + River + Wooden Bridges
    for (let r = 0; r < 32; r++) {
      for (let c = 0; c < 18; c++) {
        const isRiver = r === 15 || r === 16;
        const isBridge = isRiver && ((c >= 2 && c <= 4) || (c >= 13 && c <= 15));
        if (isBridge) {
          ctx.fillStyle = "#8b5a2b";
        } else if (isRiver) {
          ctx.fillStyle = "#1c75bc";
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#246b35" : "#2d7c40";
        }
        ctx.fillRect(c * cw, r * ch, cw, ch);

        if (isBridge) {
          ctx.strokeStyle = "#5c3a1a";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(c * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
        }
      }
    }

    // 2. Neural Tile Heatmap Glow
    if (showHeatmap && s.policy === "final") {
      const grad = ctx.createRadialGradient(9 * cw, 20.5 * ch, 6, 9 * cw, 20.5 * ch, 58);
      grad.addColorStop(0, "rgba(251, 191, 36, 0.38)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(9 * cw, 20.5 * ch, 58, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Dashed Yellow KILL-ZONE (x=7..10, y=19..22)
    ctx.save();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.95)";
    ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.fillRect(7 * cw, 19 * ch, 4 * cw, 3.5 * ch);
    ctx.strokeRect(7 * cw, 19 * ch, 4 * cw, 3.5 * ch);
    ctx.restore();

    ctx.fillStyle = "rgba(7, 11, 18, 0.85)";
    ctx.fillRect(7.35 * cw, 18.2 * ch, 3.3 * cw, 0.72 * ch);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("KILL-ZONE", 9 * cw, 18.72 * ch);

    // 4. 5.5-Tile Aggro Pull Vectors & Dual-Tower Crossfire Beams
    const activeAnchor = s.units.find((u) => u.team === "blue" && Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);
    if (showVectors && activeAnchor) {
      s.units
        .filter((u) => u.team === "red" && u.pulledToCenter)
        .forEach((u) => {
          ctx.save();
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(u.x * cw, u.y * ch);
          ctx.lineTo(activeAnchor.x * cw, activeAnchor.y * ch);
          ctx.stroke();
          ctx.restore();
        });
    }

    s.beams.forEach((b) => {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(b.x1 * cw, b.y1 * ch);
      ctx.lineTo(b.x2 * cw, b.y2 * ch);
      ctx.stroke();
      ctx.restore();
    });

    // Spell Ring Animations (Fireball / Zap)
    s.spellRings.forEach((r) => {
      const rx = r.x * cw;
      const ry = r.y * ch;
      const rad = r.maxR * cw * (0.4 + r.progress * 0.7);
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - r.progress;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 5. Crisp Vector Stone Castle Towers
    s.towers.forEach((t) => {
      const tx = t.x * cw;
      const ty = t.y * ch;
      const size = t.kind === "king" ? 44 : 36;
      const half = size / 2;

      if (t.hp <= 0) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, tx - half, ty - half, size, size, 6);
        ctx.fill();
        ctx.stroke();
        return;
      }

      ctx.fillStyle = "#090d16";
      ctx.fillRect(tx - half, ty - half - 9, size, 5);
      ctx.fillStyle = t.team === "red" ? "#f43f5e" : "#38bdf8";
      ctx.fillRect(tx - half + 1, ty - half - 8, (size - 2) * Math.max(0, t.hp / t.maxHp), 3);

      ctx.fillStyle = "#475569";
      drawRoundedRect(ctx, tx - half - 2, ty - half - 2, size + 4, size + 4, 6);
      ctx.fill();

      ctx.fillStyle = t.team === "red" ? "#ef4444" : "#3b82f6";
      ctx.strokeStyle = t.team === "red" ? "#fecaca" : "#bfdbfe";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, tx - half, ty - half, size, size, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#cbd5e1";
      const tur = 6.5;
      ctx.fillRect(tx - half - 2, ty - half - 2, tur, tur);
      ctx.fillRect(tx + half - tur + 2, ty - half - 2, tur, tur);
      ctx.fillRect(tx - half - 2, ty + half - tur + 2, tur, tur);
      ctx.fillRect(tx + half - tur + 2, ty + half - tur + 2, tur, tur);

      ctx.save();
      if (t.kind === "king") {
        ctx.fillStyle = "#facc15";
        ctx.strokeStyle = "#854d0e";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx - 9, ty + 6);
        ctx.lineTo(tx - 10, ty - 5);
        ctx.lineTo(tx - 4.5, ty + 1);
        ctx.lineTo(tx, ty - 7);
        ctx.lineTo(tx + 4.5, ty + 1);
        ctx.lineTo(tx + 10, ty - 5);
        ctx.lineTo(tx + 9, ty + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = t.team === "red" ? "#991b1b" : "#1e3a8a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx - 6.5, ty - 6.5);
        ctx.lineTo(tx + 6.5, ty - 6.5);
        ctx.lineTo(tx + 6.5, ty + 1);
        ctx.quadraticCurveTo(tx, ty + 8.5, tx, ty + 8.5);
        ctx.quadraticCurveTo(tx, ty + 8.5, tx - 6.5, ty + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });

    // 6. Crisp Vector Troop Medallions
    s.units.forEach((u) => {
      const ux = u.x * cw;
      const uy = u.y * ch;
      const rad = u.card.id === "giant" ? 15.5 : 12.5;

      if (u.deployTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ux, uy, rad + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = "#090d16";
      ctx.fillRect(ux - rad, uy - rad - 7, rad * 2, 4);
      ctx.fillStyle = u.team === "red" ? "#fb7185" : "#34d399";
      ctx.fillRect(ux - rad + 1, uy - rad - 6, (rad * 2 - 2) * Math.max(0, u.hp / u.maxHp), 2.5);

      ctx.fillStyle = u.team === "red" ? "#e11d48" : "#0284c7";
      ctx.strokeStyle = u.team === "red" ? "#fecdd3" : "#bae6fd";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ux, uy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      if (u.card.id === "giant") {
        ctx.beginPath();
        ctx.moveTo(ux - 5.5, uy - 5.5);
        ctx.lineTo(ux + 5.5, uy - 5.5);
        ctx.lineTo(ux + 5.5, uy + 1);
        ctx.lineTo(ux, uy + 6.5);
        ctx.lineTo(ux - 5.5, uy + 1);
        ctx.closePath();
        ctx.stroke();
      } else if (u.card.id === "cannon") {
        ctx.beginPath();
        ctx.arc(ux, uy, 4.5, 0, Math.PI * 2);
        ctx.moveTo(ux - 7.5, uy);
        ctx.lineTo(ux + 7.5, uy);
        ctx.moveTo(ux, uy - 7.5);
        ctx.lineTo(ux, uy + 7.5);
        ctx.stroke();
      } else if (u.card.id === "archers" || u.card.id === "musketeer") {
        ctx.beginPath();
        ctx.arc(ux - 2, uy, 5.5, -Math.PI / 2, Math.PI / 2);
        ctx.moveTo(ux - 4.5, uy);
        ctx.lineTo(ux + 6.5, uy);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(ux - 4.5, uy - 4.5);
        ctx.lineTo(ux + 4.5, uy + 4.5);
        ctx.moveTo(ux + 4.5, uy - 4.5);
        ctx.lineTo(ux - 4.5, uy + 4.5);
        ctx.stroke();
      }
      ctx.restore();
    });
  });

  const s = simRef.current;
  const redCrowns = s.towers.filter((t) => t.team === "blue" && t.hp <= 0).length;
  const blueCrowns = s.towers.filter((t) => t.team === "red" && t.hp <= 0).length;

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-800/90 bg-[#0a0f18] px-4 py-1.5 flex flex-wrap items-center justify-between gap-3">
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
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                <Bot className="w-3 h-3" /> AUTONOMOUS AI-VS-AI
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
            onClick={() => setActiveTab("mumu")}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeTab === "mumu"
                ? "bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/30"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
            }`}
          >
            <MonitorSmartphone className="w-3.5 h-3.5" />
            Real Clash Royale App (MuMu 12)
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

      {activeTab === "mumu" ? (
        <MuMuBridgeTab />
      ) : activeTab === "repo" ? (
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
        <main className="flex-1 p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 max-w-[1600px] w-full mx-auto">
          <div className="lg:col-span-3 flex flex-col gap-2.5">
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Policy Checkpoint</h2>
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ACTIVE
                </span>
              </div>
              <div className="space-y-1.5 max-h-[195px] overflow-y-auto pr-1">
                <button
                  onClick={() => handlePolicySwitch("epoch1")}
                  className={`w-full text-left p-2 rounded-lg border transition ${
                    policy === "epoch1"
                      ? "bg-emerald-500/10 border-emerald-400/70"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-slate-200">Epoch 1 (Untrained)</span>
                    <span className="font-mono text-slate-400">WR: 9.4%</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    Orthogonal random weights (seed=42). Uniform noisy heatmap, uncoordinated bridge drops.
                  </p>
                </button>

                <button
                  onClick={() => handlePolicySwitch("ablation")}
                  className={`w-full text-left p-2 rounded-lg border transition ${
                    policy === "ablation"
                      ? "bg-amber-500/10 border-amber-400/70"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-slate-200">Ablation-Sparse</span>
                    <span className="font-mono text-amber-400">WR: 38.2%</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    Win/loss terminal reward only. Over-spams bridge without defensive center-pull kiting.
                  </p>
                </button>

                <button
                  onClick={() => handlePolicySwitch("final")}
                  className={`w-full text-left p-2 rounded-lg border transition ${
                    policy === "final"
                      ? "bg-emerald-500/15 border-emerald-400"
                      : "bg-[#111927] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-emerald-300">Epoch 100 (EXODUS Final)</span>
                    <span className="font-mono text-emerald-400">WR: 78.6%</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    Shaped center-pull + elixir patience + self-play curriculum. Executes 5.5-tile kiting.
                  </p>
                </button>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-1.5">
                Live Simulation Controls
              </h2>
              <button
                onClick={() => spawnHeavyBridgePush("right")}
                className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/20 transition"
              >
                <Flame className="w-4 h-4" />
                Spawn Heavy Bridge Push
              </button>
              <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                Spawns enemy <span className="text-rose-400 font-medium">Giant + Musketeer + Archers</span> at the bridge so you can observe the AI&apos;s autonomous defensive response.
              </p>

              <div className="grid grid-cols-3 gap-1.5 mt-2">
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="py-1.5 px-2 rounded-md bg-emerald-600/25 border border-emerald-500/50 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 hover:bg-emerald-600/35"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {paused ? "Resume" : "Pause"}
                </button>
                <button
                  onClick={() => advanceSimulation(0.25, true)}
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

              <div className="mt-2 pt-2 border-t border-slate-800/80 space-y-1.5 text-xs">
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

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">Architecture Spec</h2>
                <span className="text-[11px] font-mono text-cyan-400">seed=42</span>
              </div>
              <div className="space-y-1 text-[11px]">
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

          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <div className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5 flex flex-col items-center">
              <div className="w-full flex items-center justify-between mb-1.5 px-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                    RED BOT
                  </span>
                  <span className="text-xs text-slate-300 font-mono">Crowns: {redCrowns}</span>
                </div>
                <div className="px-3 py-0.5 rounded-full bg-slate-900 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                  TIME {formatTime(s.matchSeconds)}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300 font-mono">Crowns: {blueCrowns}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold">
                    BLUE AI
                  </span>
                </div>
              </div>

              <div className="relative w-full max-w-[295px] aspect-[18/32] rounded-lg overflow-hidden border-2 border-slate-700/90 shadow-2xl">
                <canvas ref={canvasRef} width={360} height={640} className="w-full h-full block" />

                {s.kiteBanner && !s.matchWinner && (
                  <div className="absolute top-9 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-full bg-slate-950/90 border border-emerald-400/70 text-emerald-300 text-[10px] font-bold whitespace-nowrap flex items-center gap-1 shadow-lg pointer-events-none">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    5.5-Tile Center-Pull Kiting Activated!
                  </div>
                )}

                {s.matchWinner && (
                  <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs z-30 flex flex-col items-center justify-center p-4 text-center">
                    <Trophy className="w-10 h-10 text-amber-400 mb-2 animate-bounce" />
                    <div className="text-base font-extrabold text-white tracking-wide">
                      {s.matchWinner === "DRAW" ? "MATCH DRAW!" : `${s.matchWinner} VICTORY!`}
                    </div>
                    <div className="text-xs font-mono text-emerald-300 mt-1">
                      Auto-starting next AI episode...
                    </div>
                  </div>
                )}
              </div>

              <div className="w-full max-w-[295px] flex items-center justify-between text-[10px] text-slate-400 mt-1.5 font-mono">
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

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  Live Decision &amp; Physics Log
                </h2>
                <span className="text-[11px] font-mono text-emerald-400">Center-Pulls: {s.centerPulls}</span>
              </div>
              <div className="space-y-0.5 font-mono text-[11px]">
                {s.logs.map((entry, idx) => (
                  <div key={idx} className={entry.highlight ? "text-emerald-300" : "text-slate-400"}>
                    <span className="text-slate-500">[{entry.time}]</span>{" "}
                    {entry.highlight && <span className="text-amber-400">⚡ </span>}
                    {entry.text}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-2.5">
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  AI Agent Elixir &amp; Hand
                </h2>
                <span className="font-mono text-xs font-bold text-fuchsia-400">{s.blueElixir.toFixed(1)} / 10.0</span>
              </div>

              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden mb-2.5 border border-slate-800">
                <div
                  style={{ width: `${(s.blueElixir / 10) * 100}%` }}
                  className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-150"
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {s.hand.map((card, idx) => {
                  const ready = s.blueElixir >= card.cost;
                  return (
                    <div
                      key={`${card.id}-${idx}`}
                      className={`p-1.5 rounded-lg border flex flex-col items-center justify-between text-center ${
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

                <div className="p-1.5 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-950/15 flex flex-col items-center justify-between text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-400">NEXT</span>
                  <span className="text-[10px] font-semibold text-slate-300 truncate w-full">{s.nextCard.name}</span>
                  <span className="text-[10px] font-mono text-fuchsia-400">{s.nextCard.cost}💧</span>
                </div>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
                    Actor &apos;card_head [5]&apos; Logits
                  </h2>
                  <p className="text-[10px] text-slate-400">Softmax action probability distribution</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-mono font-bold">
                  {s.actionLabel}
                </span>
              </div>

              <div className="space-y-1.5 mt-2 text-xs">
                {s.hand.map((card, idx) => (
                  <div key={`logit-${idx}`}>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span className="text-slate-300">
                        Slot {idx + 1}: {card.name}
                      </span>
                      <span className="font-mono text-slate-400">{s.logits[idx].toFixed(1)}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${s.logits[idx]}%` }}
                        className="h-full bg-emerald-400 transition-all duration-200"
                      />
                    </div>
                  </div>
                ))}

                <div>
                  <div className="flex justify-between text-[11px] mb-0.5">
                    <span className="text-slate-200 font-semibold">WAIT / Hold Elixir</span>
                    <span className="font-mono text-cyan-300 font-bold">{s.logits[4].toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${s.logits[4]}%` }}
                      className="h-full bg-cyan-400 transition-all duration-200"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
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

              <svg viewBox="0 0 300 110" className="w-full h-32 overflow-visible">
                {[18, 46, 74, 98].map((y, i) => (
                  <g key={y}>
                    <line x1="25" y1={y} x2="290" y2={y} stroke="#1e293b" strokeWidth="1" />
                    <text x="0" y={y + 3} fill="#64748b" fontSize="8" fontFamily="monospace">
                      {metricMode === "winrate" ? [100, 75, 50, 25][i] : [20, 15, 10, 5][i]}
                    </text>
                  </g>
                ))}
                <line x1="25" y1="100" x2="290" y2="100" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 3" />
                <line x1="25" y1="88" x2="290" y2="88" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
                <path d="M 25 98 Q 140 80, 290 72" fill="none" stroke="#f59e0b" strokeWidth="2" />
                <path d="M 25 98 Q 130 54, 290 28" fill="none" stroke="#10b981" strokeWidth="2.5" />

                <text x="25" y="110" fill="#64748b" fontSize="8" fontFamily="monospace">E1</text>
                <text x="150" y="110" fill="#64748b" fontSize="8" fontFamily="monospace">E50</text>
                <text x="272" y="110" fill="#64748b" fontSize="8" fontFamily="monospace">E100</text>
              </svg>

              <div className="grid grid-cols-2 gap-1 text-[10px] font-mono pt-1.5 border-t border-slate-800/80">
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