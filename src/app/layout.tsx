import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "PS-AI-02 | Clash Royale RL Command Center",
  description: "From-Scratch Deep Reinforcement Learning for Clash Royale (<10M Parameters)",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body className="antialiased selection:bg-emerald-500/30 selection:text-emerald-200">{children}</body></html>;
}
