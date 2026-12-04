export type CheckpointId = "epoch_1" | "ablation_sparse" | "epoch_100";
export interface ArenaTower { id: string; team: 0 | 1; type: "princess" | "king"; x: number; y: number; hp: number; maxHp: number; }
export interface ArenaUnit { id: string; team: 0 | 1; name: string; x: number; y: number; hp: number; maxHp: number; isTank: boolean; isBuilding?: boolean; pulledTo?: { x: number; y: number } | null; }
export interface HandCard { slot: number; name: string; cost: number; icon: string; }
export interface LogEntry { time: string; text: string; tone: "cyan" | "amber" | "emerald" | "slate"; }
