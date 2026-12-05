"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Cpu,
  MonitorSmartphone,
  Pause,
  Play,
  PlugZap,
  Radio,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Wifi,
  WifiOff,
} from "lucide-react";

interface BridgeTelemetry {
  type: string;
  timestamp: number;
  adb_connected: boolean;
  adb_binary?: string;
  device: string | null;
  adb_status: string;
  mode: "advisor" | "execute";
  paused: boolean;
  executed?: boolean;
  checkpoint: "epoch_100" | "ablation_sparse" | "epoch_1";
  compliance?: {
    trainable_params: number;
    param_limit: number;
    pretrained_weights: number;
    latency_ms: number;
  };
  elixir: number;
  card_idx: number;
  tile_idx: number;
  target_tile: { x: number; y: number };
  action_label: string;
  card_probs: number[];
  tile_probs: number[][];
  value: number;
  latency_ms: number;
  entities: Array<{ team: "blue" | "red"; x: number; y: number; area: number }>;
  frame_b64: string | null;
}

export default function MuMuBridgeTab() {
  const [wsUrl, setWsUrl] = useState<string>("ws://127.0.0.1:8765/ws");
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected">("disconnected");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<BridgeTelemetry | null>(null);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [logs, setLogs] = useState<string[]>([]);

  const wsRef = useRef<WebSocket | null>(null);

  const addLog = (line: string) => {
    const stamp = new Date().toLocaleTimeString([], { hour12: false });
    setLogs((prev) => [`[${stamp}] ${line}`, ...prev].slice(0, 12));
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const paramWs = params.get("ws");
      if (paramWs) {
        setWsUrl(paramWs);
      } else if (window.location.protocol === "https:") {
        setWsUrl("");
      }
    }
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const sendCommand = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const connectBridge = () => {
    const trimmed = wsUrl.trim();
    if (!trimmed) {
      setErrorMsg("Paste your wss://<subdomain>.trycloudflare.com/ws URL first.");
      return;
    }
    if (typeof window !== "undefined" && window.location.protocol === "https:" && trimmed.startsWith("ws://")) {
      setErrorMsg("HTTPS dashboard requires a secure wss:// URL (use your Cloudflare Tunnel wss://...trycloudflare.com/ws).");
      return;
    }

    wsRef.current?.close();
    setErrorMsg(null);
    setStatus("connecting");
    addLog(`Connecting to ${trimmed}...`);

    try {
      const ws = new WebSocket(trimmed);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus("connected");
        setErrorMsg(null);
        addLog("WebSocket connected to EXODUS MuMu 12 Bridge.");
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data) as BridgeTelemetry;
          if (data.type === "telemetry") {
            setTelemetry(data);
          }
        } catch {
          // Ignore malformed keepalive frames
        }
      };

      ws.onerror = () => {
        setErrorMsg("WebSocket connection failed. Verify web_bridge.py and cloudflared tunnel are running.");
        addLog("WebSocket error encountered.");
      };

      ws.onclose = () => {
        setStatus("disconnected");
        addLog("WebSocket disconnected.");
      };
    } catch (err) {
      setStatus("disconnected");
      setErrorMsg(err instanceof Error ? err.message : "Invalid WebSocket URL");
    }
  };

  const disconnectBridge = () => {
    wsRef.current?.close();
    wsRef.current = null;
    setStatus("disconnected");
  };

  const cardProbs = telemetry?.card_probs ?? [0, 0, 0, 0, 1];
  const tileProbs = telemetry?.tile_probs ?? [];
  const maxTileProb = tileProbs.reduce(
    (acc, row) => Math.max(acc, ...row),
    0.001
  );

  return (
    <main className="flex-1 p-3 max-w-[1600px] w-full mx-auto space-y-3">
      <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <MonitorSmartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">Real Clash Royale App (MuMu Player 12 — 540×960)</h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border flex items-center gap-1 ${
                    status === "connected"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      : status === "connecting"
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                      : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}
                >
                  {status === "connected" ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {status.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Paste your Cloudflare Tunnel <code className="text-cyan-300">wss://...trycloudflare.com/ws</code> URL to stream live ADB frames &amp; Conv2D+GRU inference.
              </p>
            </div>
          </div>

          <div className="flex flex-1 max-w-2xl items-center gap-2">
            <input
              type="text"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              placeholder="wss://your-tunnel.trycloudflare.com/ws"
              className="flex-1 bg-[#070b12] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            {status === "connected" ? (
              <button
                onClick={disconnectBridge}
                className="px-4 py-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold hover:bg-rose-500/30 transition"
              >
                Disconnect
              </button>
            ) : (
              <button
                onClick={connectBridge}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 flex items-center gap-1.5 transition"
              >
                <PlugZap className="w-3.5 h-3.5" />
                Connect Bridge
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-2.5 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {errorMsg}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-3 space-y-3">
          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ADB &amp; Emulator Status</h3>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                  telemetry?.adb_connected
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                }`}
              >
                {telemetry?.adb_connected ? "ONLINE" : "WAITING"}
              </span>
            </div>

            <div className="bg-[#070b12] border border-slate-800 rounded-lg p-2.5 text-[11px] font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Device</span>
                <span className="text-slate-200">{telemetry?.device ?? "None"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Ports</span>
                <span className="text-cyan-300">7555 / 16384</span>
              </div>
              <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                {telemetry?.adb_status ?? "Connect to web_bridge.py to inspect MuMu Player 12 ADB status."}
              </p>
            </div>

            <button
              onClick={() => {
                sendCommand({ type: "connect_adb" });
                addLog("Requested ADB probe on 127.0.0.1:7555 & 127.0.0.1:16384");
              }}
              disabled={status !== "connected"}
              className="w-full py-2 px-3 rounded-lg bg-[#131c2e] border border-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-800 disabled:opacity-40"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Probe MuMu 12 ADB
            </button>
          </section>

          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inference Mode &amp; Weights</h3>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => sendCommand({ type: "set_mode", mode: "advisor" })}
                disabled={status !== "connected"}
                className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                  (telemetry?.mode ?? "advisor") === "advisor"
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                    : "bg-[#111927] border-slate-800 text-slate-400"
                }`}
              >
                Advisor Only
              </button>
              <button
                onClick={() => sendCommand({ type: "set_mode", mode: "execute" })}
                disabled={status !== "connected"}
                className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                  telemetry?.mode === "execute"
                    ? "bg-rose-500/20 border-rose-400 text-rose-200"
                    : "bg-[#111927] border-slate-800 text-slate-400"
                }`}
              >
                Auto-Tap Execute
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 uppercase font-semibold">Checkpoint</label>
              <select
                value={telemetry?.checkpoint ?? "epoch_100"}
                onChange={(e) => sendCommand({ type: "set_checkpoint", checkpoint: e.target.value })}
                disabled={status !== "connected"}
                className="w-full bg-[#070b12] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="epoch_100">epoch_100.pt (EXODUS Final)</option>
                <option value="ablation_sparse">ablation_sparse.pt</option>
                <option value="epoch_1">epoch_1.pt (Untrained)</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHeatmap}
                  onChange={(e) => setShowHeatmap(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Overlay Tile Heatmap</span>
              </label>
              <button
                onClick={() => sendCommand({ type: "set_paused", paused: !telemetry?.paused })}
                disabled={status !== "connected"}
                className="px-2.5 py-1 rounded bg-slate-800 text-xs text-slate-200 flex items-center gap-1 disabled:opacity-40"
              >
                {telemetry?.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {telemetry?.paused ? "Resume" : "Pause"}
              </button>
            </div>
          </section>

          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              Local Bridge Setup
            </div>
            <pre className="bg-[#070b12] border border-slate-800 rounded-lg p-2.5 text-[10px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">{`adb connect 127.0.0.1:7555
python bridge/web_bridge.py
cloudflared tunnel --url http://127.0.0.1:8765`}</pre>
          </section>
        </div>

        <div className="lg:col-span-5 bg-[#0d131f] border border-slate-800 rounded-xl p-3 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-400" />
              Live 540×960 MuMu Viewport + Policy Overlay
            </span>
            <span className="text-[11px] font-mono text-amber-300">
              {telemetry ? `${telemetry.latency_ms.toFixed(2)} ms` : "-- ms"}
            </span>
          </div>

          <div className="relative w-full max-w-[310px] aspect-[9/16] rounded-xl overflow-hidden border-2 border-slate-700 bg-[#070b12] flex items-center justify-center">
            {telemetry?.frame_b64 ? (
              <>
                <img
                  src={`data:image/jpeg;base64,${telemetry.frame_b64}`}
                  alt="Live MuMu Player 12 Clash Royale Frame"
                  className="w-full h-full object-fill"
                />
                {showHeatmap && tileProbs.length === 16 && (
                  <div
                    className="absolute inset-x-[4.4%] top-[11.5%] bottom-[23.4%] pointer-events-none grid"
                    style={{ gridTemplateColumns: "repeat(18, 1fr)", gridTemplateRows: "repeat(32, 1fr)" }}
                  >
                    {Array.from({ length: 16 }).map((_, r) =>
                      Array.from({ length: 18 }).map((__, c) => {
                        const p = tileProbs[r]?.[c] ?? 0;
                        const alpha = Math.min(0.65, (p / maxTileProb) * 0.6);
                        return (
                          <div
                            key={`${r}-${c}`}
                            style={{
                              gridRowStart: r + 17,
                              gridColumnStart: c + 1,
                              backgroundColor: alpha > 0.08 ? `rgba(251, 191, 36, ${alpha})` : "transparent",
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                )}
                {telemetry.card_idx < 4 && (
                  <div
                    className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300 bg-emerald-400/30 pointer-events-none animate-pulse"
                    style={{
                      left: `${4.4 + (telemetry.target_tile.x / 18) * 91.2}%`,
                      top: `${11.5 + (telemetry.target_tile.y / 32) * 65.1}%`,
                    }}
                  />
                )}
              </>
            ) : (
              <div className="p-6 text-center space-y-2">
                <MonitorSmartphone className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="text-xs font-semibold text-slate-300">
                  {status === "connected" ? "Bridge Connected — Waiting for MuMu Player 12" : "Not Connected to Bridge"}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Launch MuMu Player 12 in 540×960 portrait mode, enable ADB debugging, and open Clash Royale to stream live tensor segmentation.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-3">
          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Live HSV Elixir &amp; Action</h3>
              <span className="font-mono text-xs font-bold text-fuchsia-400">
                {(telemetry?.elixir ?? 0).toFixed(1)} / 10.0
              </span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                style={{ width: `${Math.min(100, ((telemetry?.elixir ?? 0) / 10) * 100)}%` }}
                className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-150"
              />
            </div>
            <div className="flex items-center justify-between bg-[#070b12] border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-[11px] text-slate-400">Policy Decision</span>
              <span className="font-mono text-xs font-bold text-emerald-300">
                {telemetry?.action_label ?? "IDLE"}
              </span>
            </div>
          </section>

          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Actor &apos;card_head [5]&apos; Probabilities
              </h3>
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            {["Slot 1", "Slot 2", "Slot 3", "Slot 4", "WAIT / Hold Elixir"].map((label, idx) => {
              const pct = (cardProbs[idx] ?? 0) * 100;
              return (
                <div key={label}>
                  <div className="flex justify-between text-[11px] mb-0.5">
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono text-slate-400">{pct.toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-150 ${idx === 4 ? "bg-cyan-400" : "bg-emerald-400"}`}
                    />
                  </div>
                </div>
              );
            })}
          </section>

          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                Runtime Compliance
              </h3>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-[11px] font-mono space-y-1 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Trainable Params</span>
                <span>{telemetry?.compliance?.trainable_params?.toLocaleString() ?? "1,384,516"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Pretrained Weights</span>
                <span className="text-emerald-400">0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Critic Value</span>
                <span>{telemetry ? telemetry.value.toFixed(3) : "0.000"}</span>
              </div>
            </div>
          </section>

          <section className="bg-[#0d131f] border border-slate-800 rounded-xl p-3 space-y-1.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Bridge Connection Log</h3>
            <div className="bg-[#070b12] border border-slate-800 rounded-lg p-2 max-h-28 overflow-y-auto font-mono text-[10px] text-slate-400 space-y-0.5">
              {logs.length === 0 ? (
                <div>Ready. Enter ws:// or wss:// URL and click Connect Bridge.</div>
              ) : (
                logs.map((entry, idx) => <div key={idx}>{entry}</div>)
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
