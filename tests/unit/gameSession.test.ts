import { describe, expect, it } from "vitest";
import { GameSession } from "@/game/core/GameSession";
import { ChessEngine } from "@/game/core/ChessEngine";
import type { ChessAi } from "@/game/ai/ChessAi";
import { searchMove } from "@/game/ai/FallbackAi";
import { SAVE_KEY, START_FEN, type SaveData } from "@/types/game";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  removeItem(key: string) { this.data.delete(key); }
}

class MockAi implements ChessAi {
  readonly label = "stockfish" as const;
  moves: string[] = [];
  pending: Array<(value: { token: number; uci: string }) => void> = [];
  cancels = 0;
  ready() { return Promise.resolve(); }
  setDifficulty() {}
  requestMove(_fen: string, token: number) {
    const uci = this.moves.shift();
    if (uci) return Promise.resolve({ token, uci });
    return new Promise<{ token: number; uci: string }>((resolve) => this.pending.push(resolve));
  }
  cancel() { this.cancels += 1; }
  dispose() {}
}

const policy = { autoThreefold: true, autoFiftyMove: true };

function sessionWith(ai = new MockAi(), storage = new MemoryStorage()) {
  return {
    ai,
    storage,
    session: new GameSession({ ai, storage, autoClock: false, rng: () => 0, now: () => 1_000, opponentDelayMs: 0 }),
  };
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 30));
}

describe("GameSession", () => {
  it("plays a user move and then the AI move", async () => {
    const { session, ai } = sessionWith();
    ai.moves = ["e7e5"];
    session.newGame({ mode: "ai", difficulty: "casual", timeControl: "none", drawPolicy: policy });
    expect(session.attempt("e2", "e4")).toBe("accepted");
    await flush();
    expect(session.getState().history.map((move) => move.lan)).toEqual(["e2e4", "e7e5"]);
    expect(session.getState().turn).toBe("w");
    expect(session.getState().dialogue?.text).toBeTruthy();
    session.dispose();
  });

  it("locks input while an animation is unresolved", async () => {
    const { session } = sessionWith();
    const gate: { release: (() => void) | null } = { release: null };
    session.bindBoard({
      animate: () => new Promise<void>((resolve) => { gate.release = resolve; }),
      interrupt: () => gate.release?.(),
    });
    session.newGame({ mode: "local", difficulty: "casual", timeControl: "none", drawPolicy: policy });
    expect(session.attempt("e2", "e4")).toBe("accepted");
    expect(session.getState().locked).toBe(true);
    expect(session.attempt("e7", "e5")).toBe("rejected");
    gate.release?.();
    await flush();
    expect(session.getState().locked).toBe(false);
    expect(session.getState().fen).toContain("4P3");
    session.dispose();
  });

  it("ignores a stale AI reply after restart", async () => {
    const { session, ai } = sessionWith();
    session.newGame({ mode: "ai", difficulty: "beginner", timeControl: "none", drawPolicy: policy });
    session.attempt("e2", "e4");
    await flush();
    expect(session.getState().aiThinking).toBe(true);
    session.newGame({ mode: "ai", difficulty: "beginner", timeControl: "none", drawPolicy: policy });
    ai.pending.shift()?.({ token: 1, uci: "e7e5" });
    await flush();
    expect(session.getState().fen).toBe(START_FEN);
    expect(ai.cancels).toBeGreaterThan(0);
    session.dispose();
  });

  it("undoes back to the player's decision against the AI", async () => {
    const { session, ai } = sessionWith();
    ai.moves = ["e7e5"];
    session.newGame({ mode: "ai", difficulty: "casual", timeControl: "none", drawPolicy: policy });
    session.attempt("e2", "e4");
    await flush();
    session.undo();
    expect(session.getState().fen).toBe(START_FEN);
    expect(session.getState().turn).toBe("w");
    session.dispose();
  });

  it("opens promotion, promotes, and restores the saved game", async () => {
    const storage = new MemoryStorage();
    const save: SaveData = {
      version: 1,
      mode: "local",
      difficulty: "casual",
      pgn: "",
      fen: "8/P7/8/8/8/8/8/K6k w - - 0 1",
      orientation: "white",
      whiteMs: 0,
      blackMs: 0,
      timeControl: "none",
      outcome: null,
      stats: { captures: 0, checks: 0, startedAt: 1_000 },
      drawPolicy: policy,
    };
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    const session = new GameSession({ ai: new MockAi(), storage, autoClock: false, rng: () => 0, now: () => 5_000, opponentDelayMs: 0 });
    expect(session.loadSave()).toBe(true);
    expect(session.attempt("a7", "a8")).toBe("promotion");
    session.choosePromotion("q");
    await flush();
    expect(session.getState().fen).toContain("Q7");
    const restored = new GameSession({ ai: new MockAi(), storage, autoClock: false, rng: () => 0, opponentDelayMs: 0 });
    expect(restored.loadSave()).toBe(true);
    expect(restored.getState().fen).toContain("Q7");
    expect(restored.undo()).toBe(true);
    session.dispose();
    restored.dispose();
  });

  it("flags the side to move when the clock expires", () => {
    const { session } = sessionWith();
    session.newGame({ mode: "local", difficulty: "casual", timeControl: "5+0", drawPolicy: policy });
    session.advanceClock(5 * 60 * 1000 + 10);
    expect(session.getState().outcome).toEqual({ kind: "timeout", winner: "b" });
    session.undo();
    expect(session.getState().outcome).toBeNull();
    session.dispose();
  });
});

describe("fallback search", () => {
  it("returns a legal opening move", () => {
    const uci = searchMove(START_FEN, 1);
    expect(new ChessEngine().playUci(uci)).not.toBeNull();
  });
});
