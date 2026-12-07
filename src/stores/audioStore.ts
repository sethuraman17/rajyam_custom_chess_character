import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AudioState {
  master: number;
  music: number;
  sfx: number;
  dialogue: number;
  muted: boolean;
  setMaster: (master: number) => void;
  setMusic: (music: number) => void;
  setSfx: (sfx: number) => void;
  setDialogue: (dialogue: number) => void;
  toggleMuted: () => void;
}

export const useAudio = create<AudioState>()(
  persist(
    (set) => ({
      master: 0.8,
      music: 0.28,
      sfx: 0.7,
      dialogue: 0.85,
      muted: false,
      setMaster: (master) => set({ master }),
      setMusic: (music) => set({ music }),
      setSfx: (sfx) => set({ sfx }),
      setDialogue: (dialogue) => set({ dialogue }),
      toggleMuted: () => set((state) => ({ muted: !state.muted })),
    }),
    { name: "rajyam.audio.v1" },
  ),
);
