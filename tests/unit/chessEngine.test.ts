import { describe, expect, it } from "vitest";
import { ChessEngine } from "@/game/core/ChessEngine";
import { squareIsLight } from "@/game/rendering/geometry";
import type { Square } from "chess.js";

const auto = { autoThreefold: true, autoFiftyMove: true };
const claim = { autoThreefold: false, autoFiftyMove: false };

describe("ChessEngine", () => {
  it("starts with the white queen on d1 and king on e1", () => {
    const engine = new ChessEngine();
    expect(engine.get("d1")).toMatchObject({ type: "q", color: "w" });
    expect(engine.get("e1")).toMatchObject({ type: "k", color: "w" });
    expect(engine.turn()).toBe("w");
  });

  it("rejects illegal moves and accepts legal ones", () => {
    const engine = new ChessEngine();
    expect(engine.play("e2", "e5")).toBeNull();
    expect(engine.fen()).toContain("rnbqkbnr/pppppppp");
    expect(engine.play("e2", "e4")?.san).toBe("e4");
    const capture = new ChessEngine();
    capture.playUci("e2e4");
    capture.playUci("d7d5");
    expect(capture.playUci("e4d5")?.captured).toBe("p");
  });

  it("handles castling, en passant and promotion", () => {
    const castle = new ChessEngine();
    for (const uci of ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5"]) castle.playUci(uci);
    const castled = castle.playUci("e1g1");
    expect(castled?.isKingsideCastle()).toBe(true);
    expect(castle.get("g1")?.type).toBe("k");
    expect(castle.get("f1")?.type).toBe("r");

    const passant = new ChessEngine();
    passant.playUci("e2e4");
    passant.playUci("e7e6");
    passant.playUci("e4e5");
    passant.playUci("d7d5");
    const ep = passant.playUci("e5d6");
    expect(ep?.isEnPassant()).toBe(true);
    expect(passant.get("d5")).toBeUndefined();
    expect(passant.get("d6")?.type).toBe("p");

    const promote = new ChessEngine("8/P7/8/8/8/8/8/K6k w - - 0 1");
    expect(promote.play("a7", "a8", "q")?.promotion).toBe("q");
    expect(promote.get("a8")?.type).toBe("q");
  });

  it("detects checkmate, stalemate, insufficient material and undo", () => {
    const mate = new ChessEngine();
    mate.playUci("f2f3");
    mate.playUci("e7e5");
    mate.playUci("g2g4");
    mate.playUci("d8h4");
    expect(mate.isCheckmate()).toBe(true);
    expect(mate.resolve(auto)).toEqual({ kind: "checkmate", winner: "b" });

    const stale = new ChessEngine("k7/8/1Q6/8/8/8/8/7K b - - 0 1");
    expect(stale.isStalemate()).toBe(true);
    expect(stale.resolve(auto)?.kind).toBe("stalemate");

    const bare = new ChessEngine("8/8/8/8/8/8/8/K6k w - - 0 1");
    expect(bare.isInsufficientMaterial()).toBe(true);

    const game = new ChessEngine();
    game.playUci("e2e4");
    expect(game.undo()?.san).toBe("e4");
    expect(game.fen()).toBe(new ChessEngine().fen());
  });

  it("supports claimable and automatic draws, and restores a PGN", () => {
    const fifty = new ChessEngine("8/8/8/3k4/8/3K4/3P4/8 w - - 100 80");
    expect(fifty.resolve(auto)?.kind).toBe("fifty");
    expect(fifty.resolve(claim)).toBeNull();
    expect(fifty.canClaim(claim)).toBe(true);

    const repeat = new ChessEngine();
    for (const uci of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]) repeat.playUci(uci);
    expect(repeat.isThreefoldRepetition()).toBe(true);
    expect(repeat.resolve(auto)?.kind).toBe("threefold");

    const source = new ChessEngine();
    source.playUci("e2e4");
    source.playUci("e7e5");
    const copy = new ChessEngine();
    copy.loadPgn(source.pgn());
    expect(copy.fen()).toBe(source.fen());
    copy.undo();
    expect(copy.history()).toHaveLength(1);
  });

  it("matches chess.js square colors, with h1 light", () => {
    const engine = new ChessEngine();
    expect(squareIsLight("h1")).toBe(true);
    expect(squareIsLight("a1")).toBe(false);
    const files = "abcdefgh";
    for (const file of files) {
      for (let rank = 1; rank <= 8; rank += 1) {
        const square = `${file}${rank}` as Square;
        expect(squareIsLight(square)).toBe(engine.squareColor(square) === "light");
      }
    }
  });
});
