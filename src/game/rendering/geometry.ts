import type { Square } from "chess.js";
import type { Orientation } from "@/types/game";

const FILES = "abcdefgh";

export function squareIsLight(square: Square): boolean {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return (file + rank) % 2 === 0;
}

export function squareToGrid(square: Square, orientation: Orientation): { col: number; row: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  if (orientation === "white") return { col: file, row: 8 - rank };
  return { col: 7 - file, row: rank - 1 };
}

export function gridToSquare(col: number, row: number, orientation: Orientation): Square | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const file = orientation === "white" ? col : 7 - col;
  const rank = orientation === "white" ? 8 - row : row + 1;
  return `${FILES[file]}${rank}` as Square;
}

export function enPassantSquare(from: Square, to: Square): Square {
  return `${to[0]}${from[1]}` as Square;
}

export function castleRook(color: "w" | "b", kingside: boolean): { from: Square; to: Square } {
  if (color === "w") {
    return kingside ? { from: "h1", to: "f1" } : { from: "a1", to: "d1" };
  }
  return kingside ? { from: "h8", to: "f8" } : { from: "a8", to: "d8" };
}
