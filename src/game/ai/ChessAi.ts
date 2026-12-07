import type { DifficultyId } from "@/types/game";

export interface ChessAi {
  readonly label: "stockfish" | "fallback";
  ready(): Promise<void>;
  setDifficulty(id: DifficultyId): void;
  requestMove(fen: string, token: number): Promise<{ token: number; uci: string }>;
  cancel(): void;
  dispose(): void;
}
