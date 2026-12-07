import type { Color, Move, PieceSymbol, Square } from "chess.js";

export type { Color, Move, PieceSymbol, Square };

export type GameMode = "ai" | "local" | "practice";
export type Orientation = "white" | "black";
export type DifficultyId = "beginner" | "casual" | "intermediate" | "advanced" | "master";
export type GraphicsQuality = "low" | "medium" | "high" | "ultra";
export type TimeControlId = "none" | "5+0" | "10+0" | "15+10";
export type ScreenId = "menu" | "game" | "gallery" | "settings";
export type PieceKey = "wK" | "wQ" | "wR" | "wB" | "wN" | "wP" | "bK" | "bQ" | "bR" | "bB" | "bN" | "bP";
export type PromotionPiece = "q" | "r" | "b" | "n";
export type DialogueEvent = "move" | "capture" | "check" | "castle" | "promotion" | "knight" | "victory" | "defeat";
export type EngineMode = "stockfish" | "fallback" | "off";

export type Outcome =
  | { kind: "checkmate"; winner: Color }
  | { kind: "resign"; winner: Color }
  | { kind: "timeout"; winner: Color }
  | { kind: "stalemate" }
  | { kind: "insufficient" }
  | { kind: "threefold" }
  | { kind: "fifty" };

export interface DrawPolicy {
  autoThreefold: boolean;
  autoFiftyMove: boolean;
}

export interface LegalTarget {
  to: Square;
  capture: boolean;
  promotion: boolean;
}

export interface DialogueLine {
  piece: PieceSymbol;
  color: Color;
  text: string;
  nonce: number;
}

export interface MatchStats {
  captures: number;
  checks: number;
  startedAt: number;
  endedAt?: number;
}

export interface SessionState {
  fen: string;
  pgn: string;
  turn: Color;
  mode: GameMode;
  difficulty: DifficultyId;
  orientation: Orientation;
  selected: Square | null;
  legalTargets: LegalTarget[];
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  pendingPromotion: { from: Square; to: Square; color: Color } | null;
  outcome: Outcome | null;
  locked: boolean;
  aiThinking: boolean;
  engineMode: EngineMode;
  engineNotice: string | null;
  history: Move[];
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  dialogue: DialogueLine | null;
  whiteMs: number;
  blackMs: number;
  timeControl: TimeControlId;
  stats: MatchStats;
  canClaimDraw: boolean;
  drawPolicy: DrawPolicy;
  started: boolean;
}

export interface SaveData {
  version: 1;
  mode: GameMode;
  difficulty: DifficultyId;
  pgn: string;
  fen: string;
  orientation: Orientation;
  whiteMs: number;
  blackMs: number;
  timeControl: TimeControlId;
  outcome: Outcome | null;
  stats: MatchStats;
  drawPolicy: DrawPolicy;
}

export const SAVE_KEY = "rajyam.save.v1";
export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
