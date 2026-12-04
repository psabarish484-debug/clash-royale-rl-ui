import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Team EXODUS | PS-AI-02 Clash Royale DRL Visualizer",
  description: "From-Scratch Deep Reinforcement Learning for Clash Royale (Custom Conv2D + GRU)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#070b12] text-slate-100 antialiased selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}