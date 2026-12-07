import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import type { DrawPolicy, Outcome } from "@/types/game";

export class ChessEngine {
  private chess: Chess;

  constructor(fen?: string) {
    this.chess = new Chess(fen);
  }

  load(fen: string) {
    this.chess.load(fen);
  }

  loadPgn(pgn: string) {
    const next = new Chess();
    next.loadPgn(pgn);
    this.chess = next;
  }

  fen() {
    return this.chess.fen();
  }

  pgn() {
    return this.chess.pgn();
  }

  turn(): Color {
    return this.chess.turn();
  }

  get(square: Square) {
    return this.chess.get(square);
  }

  history(): Move[] {
    return this.chess.history({ verbose: true });
  }

  movesFrom(square: Square): Move[] {
    return this.chess.moves({ square, verbose: true });
  }

  legalMoves(): Move[] {
    return this.chess.moves({ verbose: true });
  }

  isCheck() {
    return this.chess.isCheck();
  }

  isCheckmate() {
    return this.chess.isCheckmate();
  }

  isStalemate() {
    return this.chess.isStalemate();
  }

  isInsufficientMaterial() {
    return this.chess.isInsufficientMaterial();
  }

  isThreefoldRepetition() {
    return this.chess.isThreefoldRepetition();
  }

  isDraw() {
    return this.chess.isDraw();
  }

  squareColor(square: Square) {
    return this.chess.squareColor(square);
  }

  halfmoveClock() {
    return Number(this.fen().split(" ")[4] ?? 0);
  }

  kingSquare(color: Color): Square | null {
    return this.chess.findPiece({ type: "k", color })[0] ?? null;
  }

  play(from: Square, to: Square, promotion?: PieceSymbol): Move | null {
    try {
      return this.chess.move({ from, to, promotion });
    } catch {
      return null;
    }
  }

  playUci(uci: string): Move | null {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci[4] as PieceSymbol | undefined;
    return this.play(from, to, promotion);
  }

  undo(): Move | null {
    return this.chess.undo();
  }

  claimInfo() {
    return {
      threefold: this.chess.isThreefoldRepetition(),
      fifty: this.halfmoveClock() >= 100,
    };
  }

  resolve(policy: DrawPolicy): Outcome | null {
    if (this.isCheckmate()) {
      return { kind: "checkmate", winner: this.turn() === "w" ? "b" : "w" };
    }
    if (this.isStalemate()) return { kind: "stalemate" };
    if (this.isInsufficientMaterial()) return { kind: "insufficient" };
    const info = this.claimInfo();
    if (info.threefold && policy.autoThreefold) return { kind: "threefold" };
    if (info.fifty && policy.autoFiftyMove) return { kind: "fifty" };
    return null;
  }

  canClaim(policy: DrawPolicy) {
    if (this.isCheckmate() || this.isStalemate() || this.isInsufficientMaterial()) return false;
    const info = this.claimInfo();
    return (info.threefold && !policy.autoThreefold) || (info.fifty && !policy.autoFiftyMove);
  }
}
