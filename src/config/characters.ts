import type { PieceKey, PieceSymbol } from "@/types/game";

export interface PieceLayout {
  maxW: number;
  maxH: number;
}

/** Fractions of a square. White busts rise above the square; the knight is kept narrower. */
export const pieceLayout: Record<PieceKey, PieceLayout> = {
  wK: { maxW: 0.92, maxH: 1.36 },
  wQ: { maxW: 0.86, maxH: 1.36 },
  wR: { maxW: 0.88, maxH: 1.34 },
  wB: { maxW: 0.9, maxH: 1.28 },
  wN: { maxW: 0.86, maxH: 1.12 },
  wP: { maxW: 0.76, maxH: 1.16 },
  bK: { maxW: 0.78, maxH: 0.98 },
  bQ: { maxW: 0.8, maxH: 0.98 },
  bR: { maxW: 0.74, maxH: 0.92 },
  bB: { maxW: 0.72, maxH: 0.98 },
  bN: { maxW: 0.86, maxH: 0.98 },
  bP: { maxW: 0.64, maxH: 0.82 },
};

export interface MotionStyle {
  duration: number;
  hop: number;
  ease: string;
}

export const motionStyle: Record<PieceSymbol, MotionStyle> = {
  k: { duration: 0.52, hop: 0.03, ease: "power2.inOut" },
  q: { duration: 0.3, hop: 0.05, ease: "power3.inOut" },
  r: { duration: 0.42, hop: 0, ease: "power1.inOut" },
  b: { duration: 0.36, hop: 0.07, ease: "sine.inOut" },
  n: { duration: 0.56, hop: 0.46, ease: "power2.out" },
  p: { duration: 0.26, hop: 0.12, ease: "back.out(1.5)" },
};
