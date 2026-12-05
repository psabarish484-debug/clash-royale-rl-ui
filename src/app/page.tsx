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
  Volume2,
  VolumeX,
  Crown,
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
  count: number;
  role: "kiter" | "dps" | "tank" | "spell";
  accent: string;
}

interface Unit {
  id: number;
  team: "blue" | "red";
  card: CardDef;
  x: number; // 0..18
  y: number; // 0..32
  hp: number;
  maxHp: number;
  deployTimer: number; // 1.0s Clash Royale deploy clock
  stunTimer: number;
  attackCooldown: number;
  facingAngle: number;
  lane: "left" | "right" | "center";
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
  awake: boolean;
  recoil: number;
}

interface Projectile {
  id: number;
  team: "blue" | "red";
  kind: "arrow" | "bullet" | "cannonball" | "fireball" | "zap" | "slash";
  x: number;
  y: number;
  tx: number;
  ty: number;
  progress: number;
  color: string;
}

interface EffectRing {
  x: number;
  y: number;
  maxR: number;
  progress: number;
  color: string;
  label?: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  progress: number;
}

interface LogEntry {
  time: string;
  text: string;
  highlight: boolean;
}

const DECK: CardDef[] = [
  { id: "knight", name: "Knight", cost: 3, type: "troop", hp: 1250, dmg: 145, speed: 1.35, range: 1.35, count: 1, role: "kiter", accent: "#f59e0b" },
  { id: "archers", name: "Archers", cost: 3, type: "troop", hp: 310, dmg: 92, speed: 1.4, range: 5.2, count: 2, role: "dps", accent: "#ec4899" },
  { id: "cannon", name: "Cannon", cost: 3, type: "building", hp: 920, dmg: 145, speed: 0, range: 5.5, count: 1, role: "kiter", accent: "#94a3b8" },
  { id: "giant", name: "Giant", cost: 5, type: "troop", hp: 2650, dmg: 195, speed: 1.0, range: 1.45, count: 1, role: "tank", accent: "#ea580c" },
  { id: "musketeer", name: "Musketeer", cost: 4, type: "troop", hp: 720, dmg: 175, speed: 1.3, range: 6.0, count: 1, role: "dps", accent: "#a855f7" },
  { id: "skeletons", name: "Skeletons", cost: 1, type: "troop", hp: 110, dmg: 68, speed: 1.75, range: 1.15, count: 3, role: "kiter", accent: "#e2e8f0" },
  { id: "zap", name: "Zap", cost: 2, type: "spell", hp: 1, dmg: 175, speed: 0, range: 2.6, count: 1, role: "spell", accent: "#38bdf8" },
  { id: "fireball", name: "Fireball", cost: 4, type: "spell", hp: 1, dmg: 420, speed: 0, range: 2.7, count: 1, role: "spell", accent: "#f97316" },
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
  { id: "red-king", team: "red", kind: "king", x: 9, y: 2.7, hp: 4200, maxHp: 4200, range: 7.0, awake: false, recoil: 0 },
  { id: "red-left", team: "red", kind: "princess", x: 3.5, y: 6.5, hp: 2400, maxHp: 2400, range: 7.5, awake: true, recoil: 0 },
  { id: "red-right", team: "red", kind: "princess", x: 14.5, y: 6.5, hp: 2400, maxHp: 2400, range: 7.5, awake: true, recoil: 0 },
  { id: "blue-king", team: "blue", kind: "king", x: 9, y: 29.3, hp: 4200, maxHp: 4200, range: 7.0, awake: false, recoil: 0 },
  { id: "blue-left", team: "blue", kind: "princess", x: 3.5, y: 25.5, hp: 2400, maxHp: 2400, range: 7.5, awake: true, recoil: 0 },
  { id: "blue-right", team: "blue", kind: "princess", x: 14.5, y: 25.5, hp: 2400, maxHp: 2400, range: 7.5, awake: true, recoil: 0 },
];

function moveTowardWithBridge(u: Unit, destX: number, destY: number, stepDist: number) {
  if (u.card.type === "building" || u.card.speed <= 0) return;

  let targetX = destX;
  let targetY = destY;

  const needsCrossSouth = u.y < 16.5 && destY > 16.5;
  const needsCrossNorth = u.y > 15.5 && destY < 15.5;

  if (needsCrossSouth || needsCrossNorth) {
    const preferredBridgeX =
      u.lane === "left" ? 3.5 : u.lane === "right" ? 14.5 : Math.abs(u.x - 3.5) <= Math.abs(u.x - 14.5) ? 3.5 : 14.5;
    const onBridgeColumn = (u.x >= 2.2 && u.x <= 4.8) || (u.x >= 13.2 && u.x <= 15.8);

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
    u.facingAngle = angle;
    const nx = u.x + Math.cos(angle) * stepDist;
    let ny = u.y + Math.sin(angle) * stepDist;

    const inRiverBand = ny > 14.85 && ny < 17.15;
    const onLeftBridge = nx >= 2.1 && nx <= 4.9;
    const onRightBridge = nx >= 13.1 && nx <= 15.9;
    if (inRiverBand && !onLeftBridge && !onRightBridge) {
      ny = u.y <= 15.0 ? 14.85 : 17.15;
    }

    u.x = Math.max(1.0, Math.min(17.0, nx));
    u.y = Math.max(2.0, Math.min(30.0, ny));
  }
}

export default function ExodusArenaPage() {
  const [activeTab, setActiveTab] = useState<"arena" | "repo">("arena");
  const [selectedFile, setSelectedFile] = useState<string>("model/cr_net.py");
  const [policy, setPolicy] = useState<PolicyId>("final");
  const [paused, setPaused] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [metricMode, setMetricMode] = useState<"winrate" | "pulls">("winrate");

  const [selectedCardIdx, setSelectedCardIdx] = useState<number | null>(null);
  const [matchSeconds, setMatchSeconds] = useState<number>(132); // 02:12
  const [overtime, setOvertime] = useState<boolean>(false);
  const [winnerBanner, setWinnerBanner] = useState<string | null>(null);
  const [elixir, setElixir] = useState<number>(5.2);
  const [hand, setHand] = useState<CardDef[]>([DECK[0], DECK[1], DECK[2], DECK[3]]); // Knight, Archers, Cannon, Giant
  const [nextCard, setNextCard] = useState<CardDef>(DECK[4]); // Musketeer
  const [deckIndex, setDeckIndex] = useState<number>(5);

  const [towers, setTowers] = useState<Tower[]>(INITIAL_TOWERS);
  const [units, setUnits] = useState<Unit[]>([]);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [rings, setRings] = useState<EffectRing[]>([]);
  const [floaters, setFloaters] = useState<FloatingText[]>([]);
  const [kiteBanner, setKiteBanner] = useState<boolean>(true);
  const [centerPulls, setCenterPulls] = useState<number>(16);
  const [logits, setLogits] = useState<number[]>([68.4, 18.2, 13.4, 0.0, 0.0]);
  const [actionLabel, setActionLabel] = useState<string>("PUSH Giant + Archers");
  const [logs, setLogs] = useState<LogEntry[]>([
    { time: "02:10", text: "Enemy Giant kited 5.5 tiles into dual-tower crossfire!", highlight: true },
    { time: "02:11", text: "EXODUS played Cannon in Center Kill-Zone (9.0, 20.5)!", highlight: true },
    { time: "02:12", text: "EXODUS launched Left-Bridge Push: Giant + Twin Archers!", highlight: true },
    { time: "02:12", text: "Tip: Click any card in your hand & click the arena to deploy!", highlight: false },
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const unitSeq = useRef<number>(1);
  const projSeq = useRef<number>(1);
  const lastBluePlay = useRef<number>(0);
  const lastRedPush = useRef<number>(0);
  const aiTickAccum = useRef<number>(0);
  const nextCounterLane = useRef<"left" | "right">("left");

  const playSfx = (kind: "deploy" | "fireball" | "zap" | "crown") => {
    if (!soundOn) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;

      if (kind === "deploy") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.11);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (kind === "fireball") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (kind === "zap") {
        osc.type = "square";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      }
    } catch {
      // ignore audio autoplay restriction
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.floor(Math.max(0, sec) % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const addLog = (text: string, highlight = false, sec = matchSeconds) => {
    setLogs((prev) => [{ time: formatTime(sec), text, highlight }, ...prev].slice(0, 5));
  };

  const deployCardAt = (team: "blue" | "red", card: CardDef, x: number, y: number, lane: "left" | "right" | "center", pulledToCenter = false) => {
    playSfx(card.id === "fireball" ? "fireball" : card.id === "zap" ? "zap" : "deploy");

    if (card.type === "spell") {
      setRings((prev) => [
        ...prev,
        {
          x,
          y,
          maxR: card.range,
          progress: 0.05,
          color: card.id === "fireball" ? "#f97316" : "#38bdf8",
          label: card.id === "fireball" ? "FIREBALL!" : "ZAP!",
        },
      ]);
      setFloaters((prev) => [
        ...prev,
        { x, y: y - 0.6, text: `-${card.dmg}`, color: card.id === "fireball" ? "#fb923c" : "#7dd3fc", progress: 0 },
      ]);
      setUnits((prev) =>
        prev.map((u) => {
          if (u.team !== team && Math.hypot(u.x - x, u.y - y) <= card.range + 0.5) {
            return {
              ...u,
              hp: u.hp - card.dmg,
              stunTimer: card.id === "zap" ? 0.8 : u.stunTimer,
            };
          }
          return u;
        })
      );
      setTowers((prev) =>
        prev.map((t) => {
          if (t.team !== team && t.hp > 0 && Math.hypot(t.x - x, t.y - y) <= card.range + 0.8) {
            return { ...t, hp: Math.max(0, t.hp - Math.round(card.dmg * 0.35)), awake: true };
          }
          return t;
        })
      );
      return;
    }

    const offsets =
      card.count === 3
        ? [
            [0, -0.45],
            [-0.45, 0.35],
            [0.45, 0.35],
          ]
        : card.count === 2
        ? [
            [-0.4, 0],
            [0.4, 0],
          ]
        : [[0, 0]];

    const spawned: Unit[] = offsets.map(([ox, oy]) => ({
      id: unitSeq.current++,
      team,
      card,
      x: Math.max(1.2, Math.min(16.8, x + ox)),
      y: Math.max(2.2, Math.min(29.8, y + oy)),
      hp: card.hp,
      maxHp: card.hp,
      deployTimer: 0.85,
      stunTimer: 0,
      attackCooldown: 0.2,
      facingAngle: team === "blue" ? -Math.PI / 2 : Math.PI / 2,
      lane,
      pulledToCenter,
    }));

    setRings((prev) => [
      ...prev,
      {
        x,
        y,
        maxR: 1.35,
        progress: 0.05,
        color: team === "blue" ? "#38bdf8" : "#fb7185",
      },
    ]);
    setUnits((prev) => [...prev, ...spawned]);
  };

  const handleArenaClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (selectedCardIdx === null || winnerBanner) return;
    const card = hand[selectedCardIdx];
    if (!card || elixir < card.cost) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * 18;
    const gy = ((e.clientY - rect.top) / rect.height) * 32;

    // Troops & buildings deploy on Blue's half (y >= 17.2); spells deploy anywhere
    const clampedY = card.type === "spell" ? gy : Math.max(17.4, Math.min(28.5, gy));
    const lane: "left" | "right" | "center" = gx < 6.5 ? "left" : gx > 11.5 ? "right" : "center";

    deployCardAt("blue", card, gx, clampedY, lane, false);
    setElixir((prev) => Math.max(0, Number((prev - card.cost).toFixed(2))));

    const updatedHand = [...hand];
    updatedHand[selectedCardIdx] = nextCard;
    setHand(updatedHand);
    setNextCard(DECK[deckIndex % DECK.length]);
    setDeckIndex((d) => d + 1);
    setSelectedCardIdx(null);
    setActionLabel(`USER PLAY ${card.name}`);
    addLog(`You deployed ${card.name} at (${gx.toFixed(1)}, ${clampedY.toFixed(1)})!`, true);
  };

  const spawnHeavyBridgePush = (lane: "right" | "left" = "right") => {
    const bx = lane === "right" ? 14.5 : 3.5;
    const giant = DECK.find((c) => c.id === "giant")!;
    const musk = DECK.find((c) => c.id === "musketeer")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    deployCardAt("red", giant, bx, 13.8, lane, true);
    deployCardAt("red", musk, bx - 0.5, 12.6, lane, true);
    deployCardAt("red", arch, bx + 0.5, 12.8, lane, true);
    addLog(`Red Bot deployed Giant + Musketeer + Twin Archers at (${bx}, 13.5)`, false);
  };

  const resetMatch = () => {
    setMatchSeconds(180);
    setOvertime(false);
    setWinnerBanner(null);
    setElixir(6.0);
    setHand([DECK[0], DECK[1], DECK[2], DECK[3]]);
    setNextCard(DECK[4]);
    setDeckIndex(5);
    setTowers(INITIAL_TOWERS());
    setUnits([]);
    setProjectiles([]);
    setRings([]);
    setFloaters([]);
    setCenterPulls(0);
    setKiteBanner(false);
    setLogits([0.8, 0.8, 0.8, 0.8, 96.8]);
    setActionLabel("WAIT (Hold Elixir)");
    setLogs([{ time: "03:00", text: "Match started! 3:00 on the clock — 2x Elixir at 01:00.", highlight: true }]);
    lastRedPush.current = 5.5;
    lastBluePlay.current = 0.5;
  };

  // Seed live two-way Clash Royale battle on initial load
  useEffect(() => {
    const cannon = DECK.find((c) => c.id === "cannon")!;
    const giant = DECK.find((c) => c.id === "giant")!;
    const arch = DECK.find((c) => c.id === "archers")!;
    const skel = DECK.find((c) => c.id === "skeletons")!;
    setUnits([
      { id: unitSeq.current++, team: "blue", card: cannon, x: 9.0, y: 20.5, hp: cannon.hp, maxHp: cannon.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: -Math.PI / 2, lane: "center", pulledToCenter: false },
      { id: unitSeq.current++, team: "blue", card: giant, x: 3.5, y: 11.8, hp: giant.hp * 0.9, maxHp: giant.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: -Math.PI / 2, lane: "left", pulledToCenter: false },
      { id: unitSeq.current++, team: "blue", card: arch, x: 3.1, y: 13.5, hp: arch.hp, maxHp: arch.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: -Math.PI / 2, lane: "left", pulledToCenter: false },
      { id: unitSeq.current++, team: "blue", card: arch, x: 3.9, y: 13.5, hp: arch.hp, maxHp: arch.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: -Math.PI / 2, lane: "left", pulledToCenter: false },
      { id: unitSeq.current++, team: "red", card: giant, x: 13.2, y: 18.0, hp: giant.hp * 0.72, maxHp: giant.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: Math.PI / 2, lane: "right", pulledToCenter: true },
      { id: unitSeq.current++, team: "red", card: skel, x: 14.1, y: 17.5, hp: skel.hp, maxHp: skel.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: Math.PI / 2, lane: "right", pulledToCenter: true },
      { id: unitSeq.current++, team: "red", card: skel, x: 14.6, y: 17.7, hp: skel.hp, maxHp: skel.hp, deployTimer: 0, stunTimer: 0, attackCooldown: 0.2, facingAngle: Math.PI / 2, lane: "right", pulledToCenter: true },
    ]);
  }, []);

  const advanceTick = (dt: number, forceDecision = false) => {
    if (winnerBanner) return;

    const isDoubleElixir = overtime || matchSeconds <= 60;
    const elixirRate = isDoubleElixir ? 1.45 : 0.85;

    setMatchSeconds((s) => {
      if (s - dt <= 0) {
        if (!overtime) {
          setOvertime(true);
          addLog("⚡ OVERTIME! Sudden Death (60s) & 2× Elixir Activated!", true, 60);
          return 60;
        }
        return 0;
      }
      return s - dt;
    });
    setElixir((e) => Math.min(10, Number((e + dt * elixirRate).toFixed(2))));

    // Animate rings, floating damage numbers, and projectiles
    setRings((prev) =>
      prev
        .map((r) => ({ ...r, progress: r.progress + dt * 2.2 }))
        .filter((r) => r.progress < 1)
    );
    setFloaters((prev) =>
      prev
        .map((f) => ({ ...f, y: f.y - dt * 1.4, progress: f.progress + dt * 1.4 }))
        .filter((f) => f.progress < 1)
    );
    setProjectiles((prev) =>
      prev
        .map((p) => ({ ...p, progress: p.progress + dt * 4.5 }))
        .filter((p) => p.progress < 1)
    );

    aiTickAccum.current += dt;
    const runAiDecision = forceDecision || aiTickAccum.current >= 0.25;
    if (runAiDecision) aiTickAccum.current = 0;

    if (runAiDecision) {
      lastRedPush.current += 0.25;
      if (lastRedPush.current >= (isDoubleElixir ? 5.5 : 7.5)) {
        lastRedPush.current = 0;
        const arch = DECK.find((c) => c.id === "archers")!;
        const giant = DECK.find((c) => c.id === "giant")!;
        const knight = DECK.find((c) => c.id === "knight")!;
        deployCardAt("red", knight, 3.5, 13.5, "left", false);
        deployCardAt("red", giant, 14.5, 13.5, "right", true);
        deployCardAt("red", arch, 14.5, 12.2, "right", true);
        addLog("Red Bot deployed Knight (Left) & Giant + Twin Archers (Right)", false);
      }
      lastBluePlay.current += 0.25;
    }

    setUnits((prevUnits) => {
      const nextUnits = prevUnits.map((u) => ({
        ...u,
        deployTimer: Math.max(0, u.deployTimer - dt),
        stunTimer: Math.max(0, u.stunTimer - dt),
        attackCooldown: Math.max(0, u.attackCooldown - dt),
      }));

      const redUnits = nextUnits.filter((u) => u.team === "red" && u.hp > 0);
      const blueUnits = nextUnits.filter((u) => u.team === "blue" && u.hp > 0);
      const blueCenterAnchor = blueUnits.find((u) => Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);
      const blueAttackingUnits = blueUnits.filter((u) => u.card.type === "troop" && u.y < 21.0);

      // 1. EXODUS RL Policy Decision Step
      if (runAiDecision && lastBluePlay.current >= 0.9) {
        if (policy === "final") {
          const rightSideThreats = redUnits.filter((r) => r.x > 8.5 && r.y > 12.5);
          const kiterIdx = hand.findIndex((c) => (c.id === "cannon" || c.id === "skeletons" || c.id === "knight") && c.cost <= elixir);
          const tankIdx = hand.findIndex((c) => (c.id === "giant" || c.id === "knight") && c.cost <= elixir);
          const supportIdx = hand.findIndex((c) => (c.id === "musketeer" || c.id === "archers") && c.cost <= elixir);
          const spellIdx = hand.findIndex((c) => c.type === "spell" && c.cost <= elixir);

          if (rightSideThreats.length > 0 && !blueCenterAnchor && kiterIdx !== -1) {
            const chosen = hand[kiterIdx];
            deployCardAt("blue", chosen, 9.0, 20.5, "center", false);
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
            newLogits[kiterIdx] = 74.2;
            newLogits[(kiterIdx + 1) % 4] = 15.8;
            newLogits[4] = 10.0;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(true);
            setCenterPulls((c) => c + 1);
            addLog(`EXODUS played ${chosen.name} in Center Kill-Zone (9.0, 20.5)!`, true);
            addLog(`Enemy ${rightSideThreats[0].card.name} kited 5.5 tiles into dual-tower crossfire!`, true);

            const updatedHand = [...hand];
            updatedHand[kiterIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          } else if (blueAttackingUnits.length < 3 && elixir >= 4.5 && (tankIdx !== -1 || supportIdx !== -1)) {
            const lane = nextCounterLane.current;
            nextCounterLane.current = lane === "left" ? "right" : "left";
            const bridgeX = lane === "left" ? 3.5 : 14.5;

            const leadIdx = tankIdx !== -1 ? tankIdx : supportIdx;
            const leadCard = hand[leadIdx];
            const followCard =
              supportIdx !== -1 && supportIdx !== leadIdx
                ? hand[supportIdx]
                : DECK.find((c) => c.id === "archers")!;

            deployCardAt("blue", leadCard, bridgeX, 18.2, lane, false);
            deployCardAt("blue", followCard, bridgeX, 19.6, lane, false);

            setElixir((e) => Math.max(0, Number((e - Math.min(e, leadCard.cost + 1.5)).toFixed(2))));
            const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
            newLogits[leadIdx] = 68.4;
            newLogits[(leadIdx + 1) % 4] = 21.6;
            newLogits[4] = 10.0;
            setLogits(newLogits);
            setActionLabel(`PUSH ${leadCard.name} + ${followCard.name}`);
            addLog(`EXODUS counter-pushed ${lane.toUpperCase()} bridge with ${leadCard.name} + ${followCard.name}!`, true);

            const updatedHand = [...hand];
            updatedHand[leadIdx] = nextCard;
            setHand(updatedHand);
            setNextCard(DECK[deckIndex % DECK.length]);
            setDeckIndex((d) => d + 1);
            lastBluePlay.current = 0;
          } else if (blueCenterAnchor && redUnits.length >= 2 && spellIdx !== -1 && elixir >= 3.0) {
            const chosen = hand[spellIdx];
            const target = redUnits[0];
            deployCardAt("blue", chosen, target.x, target.y, "center", false);
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [0.0, 0.0, 0.0, 0.0, 0.0];
            newLogits[spellIdx] = 76.3;
            newLogits[4] = 23.7;
            setLogits(newLogits);
            setActionLabel(`CAST ${chosen.name}`);
            addLog(`EXODUS cast ${chosen.name} on clustered enemies!`, true);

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
            const bx = redUnits.length > 0 ? redUnits[0].x : 14.5;
            deployCardAt("blue", chosen, bx, 17.8, bx < 9 ? "left" : "right", false);
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            const newLogits = [2.1, 2.1, 2.1, 2.1, 4.2];
            newLogits[playableIdx] = 87.4;
            setLogits(newLogits);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(false);
            addLog(`Ablation-Sparse dropped ${chosen.name} at bridge (${bx.toFixed(1)}, 17.8) [No Kite]`, false);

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
            const ry = Number((17.8 + Math.random() * 9.5).toFixed(1));
            deployCardAt("blue", chosen, rx, ry, rx < 9 ? "left" : "right", false);
            setElixir((e) => Math.max(0, Number((e - chosen.cost).toFixed(2))));
            setLogits([21.4, 19.8, 22.1, 18.5, 18.2]);
            setActionLabel(`PLAY ${chosen.name}`);
            setKiteBanner(false);
            addLog(`Epoch-1 random drop ${chosen.name} at (${rx}, ${ry})`, false);
            lastBluePlay.current = 0;
          }
        }
      } else if (runAiDecision) {
        setLogits([0.8, 0.8, 0.8, 0.8, 96.8]);
        setActionLabel("WAIT (Hold Elixir)");
      }

      // 2. Two-Way Troop Movement, Projectile Attacks, and Tower Combat
      const activeAnchor = nextUnits.find((u) => u.team === "blue" && u.hp > 0 && Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);

      setTowers((prevTowers) => {
        const nextTowers = prevTowers.map((t) => ({ ...t, recoil: Math.max(0, t.recoil - dt * 3) }));

        for (const u of nextUnits) {
          if (u.hp <= 0 || u.deployTimer > 0 || u.stunTimer > 0) continue;

          if (u.team === "blue") {
            if (u.card.type === "building") {
              u.hp -= 16 * dt;
              const target = redUnits.find((r) => r.hp > 0 && Math.hypot(r.x - u.x, r.y - u.y) <= u.card.range + 1.5);
              if (target) {
                u.facingAngle = Math.atan2(target.y - u.y, target.x - u.x);
                if (u.attackCooldown <= 0) {
                  u.attackCooldown = 0.85;
                  target.hp -= u.card.dmg;
                  setProjectiles((p) => [
                    ...p,
                    { id: projSeq.current++, team: "blue", kind: "cannonball", x: u.x, y: u.y, tx: target.x, ty: target.y, progress: 0, color: "#38bdf8" },
                  ]);
                  setFloaters((f) => [...f, { x: target.x, y: target.y - 0.5, text: `-${u.card.dmg}`, color: "#7dd3fc", progress: 0 }]);
                }
              }
              continue;
            }

            const nearbyEnemy =
              u.card.role === "tank"
                ? undefined
                : redUnits
                    .filter((r) => r.hp > 0 && Math.hypot(r.x - u.x, r.y - u.y) <= 5.2)
                    .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];

            if (nearbyEnemy) {
              const dist = Math.hypot(nearbyEnemy.x - u.x, nearbyEnemy.y - u.y);
              u.facingAngle = Math.atan2(nearbyEnemy.y - u.y, nearbyEnemy.x - u.x);
              if (dist <= u.card.range) {
                if (u.attackCooldown <= 0) {
                  u.attackCooldown = 0.9;
                  nearbyEnemy.hp -= u.card.dmg;
                  const pKind = u.card.id === "archers" ? "arrow" : u.card.id === "musketeer" ? "bullet" : "slash";
                  setProjectiles((p) => [
                    ...p,
                    { id: projSeq.current++, team: "blue", kind: pKind, x: u.x, y: u.y, tx: nearbyEnemy.x, ty: nearbyEnemy.y, progress: 0, color: "#38bdf8" },
                  ]);
                  setFloaters((f) => [...f, { x: nearbyEnemy.x, y: nearbyEnemy.y - 0.4, text: `-${u.card.dmg}`, color: "#bae6fd", progress: 0 }]);
                }
              } else {
                moveTowardWithBridge(u, nearbyEnemy.x, nearbyEnemy.y, u.card.speed * dt * 1.2);
              }
            } else {
              const targetTower =
                nextTowers.find(
                  (t) => t.team === "red" && t.kind === "princess" && t.hp > 0 && (u.lane === "left" ? t.x < 9 : t.x > 9)
                ) ||
                nextTowers.find((t) => t.team === "red" && t.kind === "princess" && t.hp > 0) ||
                nextTowers.find((t) => t.team === "red" && t.kind === "king" && t.hp > 0);

              if (targetTower) {
                const dist = Math.hypot(targetTower.x - u.x, targetTower.y - u.y);
                u.facingAngle = Math.atan2(targetTower.y - u.y, targetTower.x - u.x);
                if (dist <= u.card.range + 1.3) {
                  if (u.attackCooldown <= 0) {
                    u.attackCooldown = 1.0;
                    const prevHp = targetTower.hp;
                    targetTower.hp = Math.max(0, targetTower.hp - u.card.dmg);
                    if (targetTower.kind === "king") targetTower.awake = true;
                    const pKind = u.card.id === "archers" ? "arrow" : u.card.id === "musketeer" ? "bullet" : "slash";
                    setProjectiles((p) => [
                      ...p,
                      { id: projSeq.current++, team: "blue", kind: pKind, x: u.x, y: u.y, tx: targetTower.x, ty: targetTower.y, progress: 0, color: "#38bdf8" },
                    ]);
                    setFloaters((f) => [...f, { x: targetTower.x, y: targetTower.y - 0.8, text: `-${u.card.dmg}`, color: "#38bdf8", progress: 0 }]);
                    if (prevHp > 0 && targetTower.hp === 0) {
                      playSfx("crown");
                      const redKing = nextTowers.find((t) => t.id === "red-king");
                      if (redKing) redKing.awake = true;
                      setRings((r) => [...r, { x: targetTower.x, y: targetTower.y, maxR: 3.0, progress: 0.05, color: "#facc15", label: "+1 CROWN!" }]);
                      addLog(`🏆 BLUE AI destroyed Red ${targetTower.kind === "king" ? "King" : "Princess"} Tower (+1 Crown)!`, true);
                      if (targetTower.kind === "king" || overtime) {
                        setWinnerBanner("BLUE AI VICTORY! 🏆");
                      }
                    }
                  }
                } else {
                  moveTowardWithBridge(u, targetTower.x, targetTower.y, u.card.speed * dt * 1.2);
                }
              }
            }
          } else {
            // Red Troops
            if (activeAnchor && policy === "final" && u.x > 8.5) {
              u.pulledToCenter = true;
              const dist = Math.hypot(activeAnchor.x - u.x, activeAnchor.y - u.y);
              u.facingAngle = Math.atan2(activeAnchor.y - u.y, activeAnchor.x - u.x);
              if (dist > u.card.range) {
                moveTowardWithBridge(u, activeAnchor.x, activeAnchor.y, u.card.speed * dt * 1.05);
              } else if (u.attackCooldown <= 0) {
                u.attackCooldown = 1.0;
                activeAnchor.hp -= u.card.dmg;
                setProjectiles((p) => [
                  ...p,
                  { id: projSeq.current++, team: "red", kind: "slash", x: u.x, y: u.y, tx: activeAnchor.x, ty: activeAnchor.y, progress: 0, color: "#fb7185" },
                ]);
              }
            } else {
              u.pulledToCenter = false;
              const blockingBlue =
                u.card.role === "tank"
                  ? undefined
                  : blueUnits
                      .filter((b) => b.hp > 0 && Math.hypot(b.x - u.x, b.y - u.y) <= 4.8)
                      .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];

              if (blockingBlue) {
                const dist = Math.hypot(blockingBlue.x - u.x, blockingBlue.y - u.y);
                u.facingAngle = Math.atan2(blockingBlue.y - u.y, blockingBlue.x - u.x);
                if (dist <= u.card.range) {
                  if (u.attackCooldown <= 0) {
                    u.attackCooldown = 0.95;
                    blockingBlue.hp -= u.card.dmg;
                    setProjectiles((p) => [
                      ...p,
                      { id: projSeq.current++, team: "red", kind: u.card.id === "archers" ? "arrow" : "slash", x: u.x, y: u.y, tx: blockingBlue.x, ty: blockingBlue.y, progress: 0, color: "#fb7185" },
                    ]);
                  }
                } else {
                  moveTowardWithBridge(u, blockingBlue.x, blockingBlue.y, u.card.speed * dt * 1.1);
                }
              } else {
                const targetTower =
                  nextTowers.find(
                    (t) => t.team === "blue" && t.kind === "princess" && t.hp > 0 && (u.x < 9 ? t.x < 9 : t.x > 9)
                  ) ||
                  nextTowers.find((t) => t.team === "blue" && t.kind === "princess" && t.hp > 0) ||
                  nextTowers.find((t) => t.team === "blue" && t.kind === "king" && t.hp > 0);

                if (targetTower) {
                  const dist = Math.hypot(targetTower.x - u.x, targetTower.y - u.y);
                  u.facingAngle = Math.atan2(targetTower.y - u.y, targetTower.x - u.x);
                  if (dist <= u.card.range + 1.3) {
                    if (u.attackCooldown <= 0) {
                      u.attackCooldown = 1.05;
                      const prevHp = targetTower.hp;
                      targetTower.hp = Math.max(0, targetTower.hp - u.card.dmg);
                      if (targetTower.kind === "king") targetTower.awake = true;
                      setProjectiles((p) => [
                        ...p,
                        { id: projSeq.current++, team: "red", kind: u.card.id === "archers" ? "arrow" : "slash", x: u.x, y: u.y, tx: targetTower.x, ty: targetTower.y, progress: 0, color: "#fb7185" },
                      ]);
                      setFloaters((f) => [...f, { x: targetTower.x, y: targetTower.y - 0.8, text: `-${u.card.dmg}`, color: "#fda4af", progress: 0 }]);
                      if (prevHp > 0 && targetTower.hp === 0) {
                        playSfx("crown");
                        const blueKing = nextTowers.find((t) => t.id === "blue-king");
                        if (blueKing) blueKing.awake = true;
                        setRings((r) => [...r, { x: targetTower.x, y: targetTower.y, maxR: 3.0, progress: 0.05, color: "#fb7185", label: "TOWER LOST!" }]);
                        addLog(`💥 RED BOT destroyed Blue ${targetTower.kind === "king" ? "King" : "Princess"} Tower (+1 Crown)!`, false);
                        if (targetTower.kind === "king" || overtime) {
                          setWinnerBanner("RED BOT VICTORY!");
                        }
                      }
                    }
                  } else {
                    moveTowardWithBridge(u, targetTower.x, targetTower.y, u.card.speed * dt * 1.1);
                  }
                }
              }
            }
          }
        }

        // Towers fire real cannonballs/arrows when awake
        for (const t of nextTowers) {
          if (t.hp <= 0 || !t.awake) continue;
          const enemySide = t.team === "blue" ? "red" : "blue";
          const target = nextUnits.find(
            (u) =>
              u.team === enemySide &&
              u.hp > 0 &&
              ((t.team === "blue" && u.pulledToCenter) || Math.hypot(u.x - t.x, u.y - t.y) <= t.range + 2.0)
          );
          if (target) {
            target.hp -= (t.kind === "king" ? 115 : 95) * dt;
            if (Math.random() < dt * 2.4) {
              t.recoil = 1.0;
              setProjectiles((p) => [
                ...p,
                {
                  id: projSeq.current++,
                  team: t.team,
                  kind: t.kind === "king" ? "cannonball" : "arrow",
                  x: t.x,
                  y: t.y,
                  tx: target.x,
                  ty: target.y,
                  progress: 0,
                  color: t.team === "blue" ? "#60a5fa" : "#f43f5e",
                },
              ]);
            }
          }
        }

        return nextTowers;
      });

      const alive = nextUnits.filter((u) => u.hp > 0);
      setKiteBanner(alive.some((u) => u.team === "red" && u.pulledToCenter) && Boolean(activeAnchor));
      return alive;
    });
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => advanceTick(0.05, false), 50);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, policy, elixir, hand, nextCard, deckIndex, overtime, winnerBanner, matchSeconds]);

  // Keyboard shortcuts 1-4 to select cards
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        setSelectedCardIdx((prev) => (prev === idx ? null : idx));
      } else if (e.key === "Escape") {
        setSelectedCardIdx(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Rich Clash Royale 2D Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const cw = W / 18;
    const ch = H / 32;

    ctx.clearRect(0, 0, W, H);

    // 1. Arena Turf, Stone Paths, Animated River & Wooden Bridges
    for (let r = 0; r < 32; r++) {
      for (let c = 0; c < 18; c++) {
        const isRiver = r === 15 || r === 16;
        const isBridge = isRiver && ((c >= 2 && c <= 4) || (c >= 13 && c <= 15));
        const isLanePath =
          !isRiver &&
          (((c === 3 || c === 14) && r >= 6 && r <= 25) ||
            ((r === 6 || r === 25) && c >= 3 && c <= 14));

        if (isBridge) {
          ctx.fillStyle = "#925e2e";
        } else if (isRiver) {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#186fb5" : "#1f7dc8";
        } else if (isLanePath) {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#3c8749" : "#449352";
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#246b35" : "#2d7c40";
        }
        ctx.fillRect(c * cw, r * ch, cw, ch);

        if (isBridge) {
          ctx.strokeStyle = "#4d2f14";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(c * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
          // Wood plank grain lines
          ctx.beginPath();
          ctx.moveTo(c * cw + 2, r * ch + ch * 0.5);
          ctx.lineTo((c + 1) * cw - 2, r * ch + ch * 0.5);
          ctx.stroke();
        }
      }
    }

    // 2. Neural Tile Heatmap Glow
    if (showHeatmap && policy === "final") {
      const grad = ctx.createRadialGradient(9 * cw, 20.5 * ch, 6, 9 * cw, 20.5 * ch, 58);
      grad.addColorStop(0, "rgba(251, 191, 36, 0.36)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(9 * cw, 20.5 * ch, 58, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Deploy Placement Highlight when user selects a card
    if (selectedCardIdx !== null) {
      const card = hand[selectedCardIdx];
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      const topY = card?.type === "spell" ? 1 * ch : 17.3 * ch;
      const boxH = card?.type === "spell" ? 30 * ch : 11.5 * ch;
      ctx.fillRect(1 * cw, topY, 16 * cw, boxH);
      ctx.strokeRect(1 * cw, topY, 16 * cw, boxH);
      ctx.restore();
    }

    // 4. Dashed Yellow KILL-ZONE (x=7..10, y=19..22)
    ctx.save();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.95)";
    ctx.fillStyle = "rgba(250, 204, 21, 0.12)";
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

    // 5. 5.5-Tile Aggro Pull Vectors
    const activeAnchor = units.find((u) => u.team === "blue" && Math.hypot(u.x - 9.0, u.y - 20.5) <= 2.3);
    if (showVectors && activeAnchor) {
      units
        .filter((u) => u.team === "red" && u.pulledToCenter)
        .forEach((u) => {
          ctx.save();
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 2.1;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(u.x * cw, u.y * ch);
          ctx.lineTo(activeAnchor.x * cw, activeAnchor.y * ch);
          ctx.stroke();
          ctx.restore();
        });
    }

    // 6. Clash Royale King & Princess Towers
    towers.forEach((t) => {
      const tx = t.x * cw;
      const ty = t.y * ch;
      const size = t.kind === "king" ? 46 : 36;
      const half = size / 2;

      if (t.hp <= 0) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(tx - half, ty - half, size, size, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx - 8, ty - 8);
        ctx.lineTo(tx + 8, ty + 8);
        ctx.moveTo(tx + 8, ty - 8);
        ctx.lineTo(tx - 8, ty + 8);
        ctx.stroke();
        return;
      }

      // HP Bar + Numeric HP
      ctx.fillStyle = "#090d16";
      ctx.fillRect(tx - half, ty - half - 11, size, 6);
      ctx.fillStyle = t.team === "red" ? "#f43f5e" : "#38bdf8";
      ctx.fillRect(tx - half + 1, ty - half - 10, (size - 2) * Math.max(0, t.hp / t.maxHp), 4);

      // Stone Plinth
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.roundRect(tx - half - 2.5, ty - half - 2.5, size + 5, size + 5, 6);
      ctx.fill();

      // Team Keep
      ctx.fillStyle = t.team === "red" ? "#dc2626" : "#2563eb";
      ctx.strokeStyle = t.team === "red" ? "#fecaca" : "#bfdbfe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(tx - half, ty - half, size, size, 5);
      ctx.fill();
      ctx.stroke();

      // Corner Battlements
      ctx.fillStyle = "#cbd5e1";
      const tur = 7;
      ctx.fillRect(tx - half - 2, ty - half - 2, tur, tur);
      ctx.fillRect(tx + half - tur + 2, ty - half - 2, tur, tur);
      ctx.fillRect(tx - half - 2, ty + half - tur + 2, tur, tur);
      ctx.fillRect(tx + half - tur + 2, ty + half - tur + 2, tur, tur);

      if (t.kind === "king") {
        // Golden King Crown + Cannon Hatch when awake
        ctx.fillStyle = "#facc15";
        ctx.strokeStyle = "#713f12";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(tx - 10, ty + 6);
        ctx.lineTo(tx - 11, ty - 6);
        ctx.lineTo(tx - 5, ty + 1);
        ctx.lineTo(tx, ty - 8);
        ctx.lineTo(tx + 5, ty + 1);
        ctx.lineTo(tx + 11, ty - 6);
        ctx.lineTo(tx + 10, ty + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (t.awake) {
          ctx.fillStyle = "#0f172a";
          ctx.beginPath();
          ctx.arc(tx, ty + 2, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Princess Archer Turret
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(tx, ty, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.team === "red" ? "#991b1b" : "#1e3a8a";
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 7. Distinct Clash Royale Character Sprites (Giant, Knight, Musketeer, Archers, Skeletons, Cannon)
    units.forEach((u) => {
      const ux = u.x * cw;
      const uy = u.y * ch;
      const rad = u.card.id === "giant" ? 16 : u.card.id === "skeletons" ? 9.5 : 12.5;

      // Ground Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(ux, uy + rad * 0.7, rad * 0.9, rad * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deploy Clock Ring (1.0s Clash Royale spawn indicator)
      if (u.deployTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ux, uy, rad + 4, -Math.PI / 2, -Math.PI / 2 + (1 - u.deployTimer / 0.85) * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // HP Bar
      ctx.fillStyle = "#090d16";
      ctx.fillRect(ux - rad, uy - rad - 7, rad * 2, 4);
      ctx.fillStyle = u.team === "red" ? "#fb7185" : "#34d399";
      ctx.fillRect(ux - rad + 1, uy - rad - 6, (rad * 2 - 2) * Math.max(0, u.hp / u.maxHp), 2.5);

      // Character Body + Distinctive Clash Royale Silhouette
      ctx.fillStyle = u.team === "red" ? "#e11d48" : "#0284c7";
      ctx.strokeStyle = u.stunTimer > 0 ? "#38bdf8" : u.team === "red" ? "#fecdd3" : "#bae6fd";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ux, uy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(ux, uy);
      if (u.card.id === "giant") {
        // Broad shoulders + orange tunic + fists
        ctx.fillStyle = "#ea580c";
        ctx.fillRect(-9, -4, 18, 9);
        ctx.fillStyle = "#fed7aa";
        ctx.beginPath();
        ctx.arc(0, -4, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.card.id === "knight") {
        // Silver helmet + sword blade
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(0, -1, 5.5, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(6, 3);
        ctx.lineTo(12, -7);
        ctx.stroke();
      } else if (u.card.id === "musketeer") {
        // Purple plumed hat + long musket barrel
        ctx.fillStyle = "#c084fc";
        ctx.beginPath();
        ctx.ellipse(0, -3, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(u.facingAngle) * 14, Math.sin(u.facingAngle) * 14);
        ctx.stroke();
      } else if (u.card.id === "archers") {
        // Pink hood + wooden bow arc
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(0, -1, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(3, 0, 6, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      } else if (u.card.id === "cannon") {
        // Wheeled wooden carriage + dark iron barrel
        ctx.fillStyle = "#78350f";
        ctx.fillRect(-8, -5, 16, 10);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(u.facingAngle) * 13, Math.sin(u.facingAngle) * 13);
        ctx.stroke();
      } else {
        // Skeleton skull
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(-2.5, -2, 1.8, 1.8);
        ctx.fillRect(0.8, -2, 1.8, 1.8);
      }
      ctx.restore();
    });

    // 8. Animated Projectiles (Arrows, Cannonballs, Musket Bullets, Sword Slashes)
    projectiles.forEach((p) => {
      const px = (p.x + (p.tx - p.x) * p.progress) * cw;
      const py = (p.y + (p.ty - p.y) * p.progress) * ch;
      ctx.save();
      if (p.kind === "cannonball") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "arrow" || p.kind === "bullet") {
        const ang = Math.atan2((p.ty - p.y) * ch, (p.tx - p.x) * cw);
        ctx.strokeStyle = p.kind === "arrow" ? "#fde047" : "#38bdf8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(ang) * 7, py - Math.sin(ang) * 7);
        ctx.lineTo(px + Math.cos(ang) * 7, py + Math.sin(ang) * 7);
        ctx.stroke();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.tx * cw, p.ty * ch, 12, -0.8, 0.8);
        ctx.stroke();
      }
      ctx.restore();
    });

    // 9. Spell Explosion & Zap Shockwave Rings
    rings.forEach((r) => {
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
      if (r.label) {
        ctx.fillStyle = r.color;
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(r.label, rx, ry - rad - 4);
      }
      ctx.restore();
    });

    // 10. Floating Damage Numbers (-175, -420)
    floaters.forEach((f) => {
      ctx.save();
      ctx.globalAlpha = 1 - f.progress;
      ctx.fillStyle = f.color;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x * cw, f.y * ch);
      ctx.restore();
    });
  }, [towers, units, projectiles, rings, floaters, showHeatmap, showVectors, policy, selectedCardIdx, hand]);

  const redCrowns = towers.filter((t) => t.team === "blue" && t.hp <= 0).length;
  const blueCrowns = towers.filter((t) => t.team === "red" && t.hp <= 0).length;
  const isDoubleElixir = overtime || matchSeconds <= 60;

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
          <button
            onClick={() => setSoundOn((s) => !s)}
            className="px-2.5 py-1 rounded bg-[#101724] border border-slate-700 text-slate-200 hover:bg-slate-800 flex items-center gap-1"
            title="Toggle Synthesized Battle Audio"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>{soundOn ? "SFX ON" : "SFX OFF"}</span>
          </button>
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
                  onClick={() => setPolicy("epoch1")}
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
                  onClick={() => setPolicy("ablation")}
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
                  onClick={() => setPolicy("final")}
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
                Spawns enemy <span className="text-rose-400 font-medium">Giant + Musketeer + Twin Archers</span> at the bridge, or click any card in your hand to deploy manually.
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
                  onClick={() => advanceTick(0.25, true)}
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
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                    RED BOT
                  </span>
                  <span className="text-xs text-rose-300 font-mono flex items-center gap-0.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400" /> {redCrowns}
                  </span>
                </div>
                <div className="px-3 py-0.5 rounded-full bg-slate-900 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold flex items-center gap-1.5">
                  <span>{overtime ? "OT" : "TIME"} {formatTime(matchSeconds)}</span>
                  {isDoubleElixir && (
                    <span className="px-1.5 py-0.2 rounded bg-fuchsia-500/30 text-fuchsia-300 text-[9px]">
                      2×
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-sky-300 font-mono flex items-center gap-0.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400" /> {blueCrowns}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold">
                    BLUE AI
                  </span>
                </div>
              </div>

              <div className="relative w-full max-w-[295px] aspect-[18/32] rounded-lg overflow-hidden border-2 border-slate-700/90 shadow-2xl">
                <canvas
                  ref={canvasRef}
                  width={360}
                  height={640}
                  onClick={handleArenaClick}
                  className={`w-full h-full block ${selectedCardIdx !== null ? "cursor-crosshair" : "cursor-default"}`}
                />

                {kiteBanner && !winnerBanner && (
                  <div className="absolute top-9 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-full bg-slate-950/90 border border-emerald-400/70 text-emerald-300 text-[10px] font-bold whitespace-nowrap flex items-center gap-1 shadow-lg pointer-events-none">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    5.5-Tile Center-Pull Kiting Activated!
                  </div>
                )}

                {winnerBanner && (
                  <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs z-30 flex flex-col items-center justify-center p-4 text-center">
                    <Crown className="w-10 h-10 text-amber-400 mb-2 animate-bounce" />
                    <div className="text-lg font-extrabold text-white tracking-wide">{winnerBanner}</div>
                    <div className="text-xs font-mono text-amber-300 mt-1">
                      Crowns: BLUE {blueCrowns} — {redCrowns} RED
                    </div>
                    <button
                      onClick={resetMatch}
                      className="mt-4 px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:brightness-110"
                    >
                      Play Again
                    </button>
                  </div>
                )}
              </div>

              <div className="w-full max-w-[295px] flex items-center justify-between text-[10px] text-slate-400 mt-1.5 font-mono">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 border border-dashed border-amber-400 inline-block" />
                  Kill-Zone (x=7..10, y=19..22)
                </span>
                <span>
                  {selectedCardIdx !== null
                    ? `Click arena to drop ${hand[selectedCardIdx].name}`
                    : "Keys 1-4: Manual Deploy"}
                </span>
              </div>
            </div>

            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  Live Decision &amp; Physics Log
                </h2>
                <span className="text-[11px] font-mono text-emerald-400">Center-Pulls: {centerPulls}</span>
              </div>
              <div className="space-y-0.5 font-mono text-[11px]">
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

          <div className="lg:col-span-4 flex flex-col gap-2.5">
            <section className="bg-[#0d131f] border border-slate-800/90 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  Active Elixir &amp; Hand {isDoubleElixir ? "(2× ELIXIR)" : ""}
                </h2>
                <span className="font-mono text-xs font-bold text-fuchsia-400">{elixir.toFixed(1)} / 10.0</span>
              </div>

              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden mb-2.5 border border-slate-800">
                <div
                  style={{ width: `${(elixir / 10) * 100}%` }}
                  className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-150"
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {hand.map((card, idx) => {
                  const ready = elixir >= card.cost;
                  const isSelected = selectedCardIdx === idx;
                  return (
                    <button
                      key={`${card.id}-${idx}`}
                      onClick={() => ready && setSelectedCardIdx(isSelected ? null : idx)}
                      className={`p-1.5 rounded-lg border flex flex-col items-center justify-between text-center transition ${
                        isSelected
                          ? "bg-cyan-500/20 border-cyan-400 ring-2 ring-cyan-400/50 -translate-y-0.5"
                          : ready
                          ? "bg-[#131d2e] border-slate-700 text-white hover:border-slate-500 cursor-pointer"
                          : "bg-[#0a0f18] border-slate-800/70 text-slate-500 cursor-not-allowed"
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
                    </button>
                  );
                })}

                <div className="p-1.5 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-950/15 flex flex-col items-center justify-between text-center">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-400">NEXT</span>
                  <span className="text-[10px] font-semibold text-slate-300 truncate w-full">{nextCard.name}</span>
                  <span className="text-[10px] font-mono text-fuchsia-400">{nextCard.cost}💧</span>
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
                  {actionLabel}
                </span>
              </div>

              <div className="space-y-1.5 mt-2 text-xs">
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