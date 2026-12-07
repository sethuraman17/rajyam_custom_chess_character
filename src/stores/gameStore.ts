import { create } from "zustand";
import { GameSession } from "@/game/core/GameSession";
import { StockfishClient } from "@/game/ai/StockfishClient";
import { FallbackAi } from "@/game/ai/FallbackAi";
import type { ChessAi } from "@/game/ai/ChessAi";
import type { NewGameOptions } from "@/game/core/GameSession";
import type { DifficultyId, DrawPolicy, PromotionPiece, SessionState } from "@/types/game";
import type { Square } from "chess.js";

function createAi(): ChessAi {
  if (typeof Worker === "undefined") return new FallbackAi();
  return new StockfishClient();
}

export const session = new GameSession({
  ai: typeof window === "undefined" ? null : createAi(),
  storage: typeof localStorage === "undefined" ? null : localStorage,
  autoClock: typeof window !== "undefined",
});

export const useGame = create<SessionState>(() => session.getState());
session.subscribe((state) => useGame.setState(state));

export const gameActions = {
  newGame: (options: NewGameOptions) => session.newGame(options),
  loadSave: () => session.loadSave(),
  hasSave: () => session.hasSave(),
  attempt: (from: Square, to: Square) => session.attempt(from, to),
  pointerSquare: (square: Square) => session.pointerSquare(square),
  choosePromotion: (piece: PromotionPiece) => session.choosePromotion(piece),
  cancelPromotion: () => session.cancelPromotion(),
  undo: () => session.undo(),
  resign: () => session.resign(),
  claimDraw: () => session.claimDraw(),
  flip: () => session.flip(),
  setDifficulty: (id: DifficultyId) => session.setDifficulty(id),
  setDrawPolicy: (policy: DrawPolicy) => session.setDrawPolicy(policy),
};
