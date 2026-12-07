import type { DifficultyId, DrawPolicy, GraphicsQuality, TimeControlId } from "@/types/game";

export interface DifficultySetting {
  id: DifficultyId;
  label: string;
  blurb: string;
  skill: number;
  depth: number;
  movetime: number;
}

export const difficulties: DifficultySetting[] = [
  { id: "beginner", label: "Beginner", blurb: "Short search, frequent inaccuracies", skill: 0, depth: 1, movetime: 200 },
  { id: "casual", label: "Casual", blurb: "A relaxed court game", skill: 3, depth: 5, movetime: 400 },
  { id: "intermediate", label: "Intermediate", blurb: "Punishes loose pieces", skill: 8, depth: 8, movetime: 650 },
  { id: "advanced", label: "Advanced", blurb: "Looks several threats ahead", skill: 14, depth: 12, movetime: 900 },
  { id: "master", label: "Master", blurb: "Full skill, longer thought", skill: 20, depth: 15, movetime: 1200 },
];

export function difficultyById(id: DifficultyId): DifficultySetting {
  return difficulties.find((entry) => entry.id === id) ?? difficulties[1];
}

export interface TimeControlSetting {
  id: TimeControlId;
  label: string;
  baseMs: number;
  incrementMs: number;
}

export const timeControls: TimeControlSetting[] = [
  { id: "none", label: "No clock", baseMs: 0, incrementMs: 0 },
  { id: "5+0", label: "5 minutes", baseMs: 5 * 60 * 1000, incrementMs: 0 },
  { id: "10+0", label: "10 minutes", baseMs: 10 * 60 * 1000, incrementMs: 0 },
  { id: "15+10", label: "15 minutes + 10s", baseMs: 15 * 60 * 1000, incrementMs: 10_000 },
];

export function timeControlById(id: TimeControlId): TimeControlSetting {
  return timeControls.find((entry) => entry.id === id) ?? timeControls[0];
}

export const defaultDrawPolicy: DrawPolicy = {
  autoThreefold: true,
  autoFiftyMove: true,
};

export function resolutionCap(quality: GraphicsQuality, dpr: number): number {
  const caps: Record<GraphicsQuality, number> = { low: 1, medium: 1.25, high: 1.5, ultra: 2 };
  return Math.min(Math.max(dpr || 1, 1), caps[quality]);
}

export function particleDensity(quality: GraphicsQuality): number {
  const density: Record<GraphicsQuality, number> = { low: 0.25, medium: 0.55, high: 1, ultra: 1.4 };
  return density[quality];
}

export function formatClock(ms: number): string {
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
