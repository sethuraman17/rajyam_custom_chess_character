import type { PieceSymbol } from "chess.js";
import gameStart from "../../../audio/game_start.mp3";
import check from "../../../audio/check.mp3";
import checkmate from "../../../audio/checkmate.mp3";
import kingCapture from "../../../audio/king_capture.mp3";
import queenCapture from "../../../audio/queen_captures.mp3";
import queenDead from "../../../audio/queen_dead.mp3";
import rookCapture from "../../../audio/rook_captur.mp3";
import rookDead from "../../../audio/rook_dead.mp3";
import bishopCapture from "../../../audio/bishop_capture.mp3";
import bishopDead from "../../../audio/bishop_dead.mp3";
import knightCapture from "../../../audio/knight_capture.mp3";
import knightDead from "../../../audio/knight_dead.mp3";
import pawnCapture from "../../../audio/pawn_capture.mp3";
import pawnDead from "../../../audio/pawn_dead.mp3";

/** Filenames match the supplied recordings, including rook_captur and queen_captures. */
export const voiceSources = {
  game_start: gameStart,
  check,
  checkmate,
  king_capture: kingCapture,
  queen_capture: queenCapture,
  queen_dead: queenDead,
  rook_capture: rookCapture,
  rook_dead: rookDead,
  bishop_capture: bishopCapture,
  bishop_dead: bishopDead,
  knight_capture: knightCapture,
  knight_dead: knightDead,
  pawn_capture: pawnCapture,
  pawn_dead: pawnDead,
} as const;

export type VoiceId = keyof typeof voiceSources;

const pieceName: Record<PieceSymbol, "king" | "queen" | "rook" | "bishop" | "knight" | "pawn"> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
};

export function voiceForPiece(piece: PieceSymbol, moment: "capture" | "dead"): VoiceId | null {
  if (moment === "dead" && piece === "k") return null;
  return `${pieceName[piece]}_${moment}` as VoiceId;
}
