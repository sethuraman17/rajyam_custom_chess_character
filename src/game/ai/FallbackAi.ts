import { Chess, type Move } from "chess.js";
import { difficultyById } from "@/config/game";
import type { DifficultyId } from "@/types/game";
import type { ChessAi } from "@/game/ai/ChessAi";

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function evaluate(chess: Chess): number {
  if (chess.isCheckmate()) return -100_000;
  if (chess.isDraw()) return 0;
  let score = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.type === "k") continue;
      const value = VALUE[piece.type];
      score += piece.color === "w" ? value : -value;
    }
  }
  if (chess.isCheck()) score += chess.turn() === "w" ? -35 : 35;
  return chess.turn() === "w" ? score : -score;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || chess.isGameOver()) return evaluate(chess);
  const moves = chess.moves({ verbose: true }).sort((a, b) => Number(b.isCapture()) - Number(a.isCapture()));
  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -beta, -alpha);
    chess.undo();
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
}

export function searchMove(fen: string, depth: number): string {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return "";
  let best: Move = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, Math.max(0, depth - 1), -Infinity, Infinity);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return `${best.from}${best.to}${best.promotion ?? ""}`;
}

/** Weak local search used only when the Stockfish worker cannot start. */
export class FallbackAi implements ChessAi {
  readonly label = "fallback" as const;
  private difficulty: DifficultyId = "casual";
  private generation = 0;

  ready() {
    return Promise.resolve();
  }

  setDifficulty(id: DifficultyId) {
    this.difficulty = id;
  }

  async requestMove(fen: string, token: number) {
    const generation = this.generation;
    const depth = this.difficulty === "master" ? 3 : this.difficulty === "beginner" ? 1 : 2;
    const setting = difficultyById(this.difficulty);
    const uci = searchMove(fen, Math.min(depth, Math.max(1, setting.depth)));
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (generation !== this.generation) throw new Error("cancelled");
    if (!uci) throw new Error("no move");
    return { token, uci };
  }

  cancel() {
    this.generation += 1;
  }

  dispose() {
    this.cancel();
  }
}
