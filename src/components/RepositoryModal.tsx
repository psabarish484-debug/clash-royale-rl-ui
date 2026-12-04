"use client";
import React from "react";
import { FileCode2, X } from "lucide-react";
const REPO_FILES = [
  { path: "model/cr_net.py", desc: "1,894,214-param blank-weight Conv2D + GRU Actor-Critic (nn.init.orthogonal_)" },
  { path: "env/clash_arena.py", desc: "18×32 physics twin, 8-card rotation & 5.5-tile center-pull aggro engine" },
  { path: "train_ppo.py", desc: "Curriculum self-play PPO trainer + Sparse Ablation logger" },
  { path: "bridge/live_runner.py", desc: "540×960 emulator OpenCV parser -> bridge/live_state.json" },
  { path: "bridge/calibrate.py", desc: "Interactive 6-point emulator & 8-card template calibrator" },
  { path: "streamlit_app.py", desc: "Python telemetry & checkpoint inspector" },
  { path: "checkpoints/epoch_100.pt", desc: "Trained PPO-Final model weights (78.6% win rate)" },
  { path: "checkpoints/training_metrics.json", desc: "100-epoch ablation & center-pull progression logs" },
];
export default function RepositoryModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0b1120] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">Python RL Backend Architecture</h2>
            <p className="text-xs text-slate-400">PS-AI-02 • 100% From-Scratch Deep RL Model</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-2">
          {REPO_FILES.map((f) => (
            <div key={f.path} className="flex items-start justify-between rounded-lg border border-slate-800/90 bg-slate-900/60 px-3 py-2">
              <div className="flex items-start gap-2.5">
                <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-100">{f.path}</div>
                  <div className="text-[11px] text-slate-400">{f.desc}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
          <span className="text-[11px] text-slate-400">PS-AI-02 • From-Scratch RL Agent</span>
          <button onClick={onClose} className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400">Close Viewer</button>
        </div>
      </div>
    </div>
  );
}
