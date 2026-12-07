import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DifficultyId, DrawPolicy, GraphicsQuality, TimeControlId } from "@/types/game";
import { defaultDrawPolicy } from "@/config/game";

interface SettingsState {
  graphics: GraphicsQuality;
  cinematic: boolean;
  reducedMotion: boolean;
  difficulty: DifficultyId;
  timeControl: TimeControlId;
  drawPolicy: DrawPolicy;
  setGraphics: (graphics: GraphicsQuality) => void;
  setCinematic: (cinematic: boolean) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
  setDifficulty: (difficulty: DifficultyId) => void;
  setTimeControl: (timeControl: TimeControlId) => void;
  setDrawPolicy: (drawPolicy: DrawPolicy) => void;
}

const reduced =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      graphics: "high",
      cinematic: !reduced,
      reducedMotion: reduced,
      difficulty: "casual",
      timeControl: "10+0",
      drawPolicy: defaultDrawPolicy,
      setGraphics: (graphics) => set({ graphics }),
      setCinematic: (cinematic) => set({ cinematic }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setDifficulty: (difficulty) => set({ difficulty }),
      setTimeControl: (timeControl) => set({ timeControl }),
      setDrawPolicy: (drawPolicy) => set({ drawPolicy }),
    }),
    { name: "rajyam.settings.v1" },
  ),
);
