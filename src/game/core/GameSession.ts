import type { Color, Move, PieceSymbol, Square } from "chess.js";
import { timeControlById } from "@/config/game";
import type { ChessAi } from "@/game/ai/ChessAi";
import { FallbackAi } from "@/game/ai/FallbackAi";
import { ChessEngine } from "@/game/core/ChessEngine";
import { DialogueManager } from "@/game/audio/DialogueManager";
import type {
  DialogueEvent,
  DifficultyId,
  DrawPolicy,
  GameMode,
  Orientation,
  Outcome,
  PromotionPiece,
  SaveData,
  SessionState,
  TimeControlId,
} from "@/types/game";
import { SAVE_KEY } from "@/types/game";

export interface NewGameOptions {
  mode: GameMode;
  difficulty: DifficultyId;
  timeControl: TimeControlId;
  drawPolicy: DrawPolicy;
  orientation?: Orientation;
}

export interface BoardHooks {
  animate: (move: Move) => Promise<void>;
  interrupt: () => void;
}

interface SessionOptions {
  ai?: ChessAi | null;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  now?: () => number;
  rng?: () => number;
  autoClock?: boolean;
  opponentDelayMs?: number;
}

function captures(history: Move[]) {
  const byWhite: PieceSymbol[] = [];
  const byBlack: PieceSymbol[] = [];
  for (const move of history) {
    if (!move.captured) continue;
    if (move.color === "w") byWhite.push(move.captured);
    else byBlack.push(move.captured);
  }
  return { byWhite, byBlack };
}

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function dialogueEvent(move: Move, givingCheck: boolean, outcome: Outcome | null): DialogueEvent {
  if (outcome?.kind === "checkmate") return outcome.winner === move.color ? "victory" : "defeat";
  if (move.isPromotion()) return "promotion";
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "castle";
  if (givingCheck) return "check";
  if (move.isCapture()) return "capture";
  if (move.piece === "n") return "knight";
  return "move";
}

export class GameSession {
  private engine = new ChessEngine();
  private listeners = new Set<(state: SessionState) => void>();
  private hooks: BoardHooks | null = null;
  private busy = false;
  private generation = 0;
  private cachedHistory: Move[] = [];
  private lastSave = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private dialogue: DialogueManager;
  private ai: ChessAi | null;
  private readonly fallback = new FallbackAi();
  private readonly now: () => number;
  private readonly storage: SessionOptions["storage"];
  private readonly opponentDelayMs: number;
  private state: Omit<
    SessionState,
    "fen" | "pgn" | "turn" | "history" | "locked"
  >;

  constructor(options: SessionOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.storage = options.storage ?? null;
    this.opponentDelayMs = options.opponentDelayMs ?? 2000;
    this.ai = options.ai ?? null;
    this.dialogue = new DialogueManager(this.now, options.rng ?? Math.random);
    this.state = this.blank({
      mode: "ai",
      difficulty: "casual",
      timeControl: "none",
      drawPolicy: { autoThreefold: true, autoFiftyMove: true },
    });
    if (options.autoClock) {
      this.timer = setInterval(() => this.advanceClock(200), 200);
    }
  }

  subscribe(listener: (state: SessionState) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(): SessionState {
    return this.snapshot();
  }

  bindBoard(hooks: BoardHooks | null) {
    this.hooks = hooks;
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.generation += 1;
    this.ai?.dispose();
    this.fallback.dispose();
  }

  hasSave() {
    return Boolean(this.storage?.getItem(SAVE_KEY));
  }

  newGame(options: NewGameOptions) {
    this.generation += 1;
    this.ai?.cancel();
    this.hooks?.interrupt();
    this.busy = false;
    this.engine = new ChessEngine();
    this.cachedHistory = [];
    this.dialogue.reset();
    this.state = this.blank(options);
    this.ai?.setDifficulty(options.difficulty);
    this.publish();
    this.save();
    void this.ensureEngine();
  }

  loadSave() {
    const raw = this.storage?.getItem(SAVE_KEY);
    if (!raw) return false;
    try {
      const data = JSON.parse(raw) as SaveData;
      if (data.version !== 1 || !data.fen) return false;
      this.generation += 1;
      this.ai?.cancel();
      this.hooks?.interrupt();
      this.busy = false;
      this.engine = new ChessEngine();
      if (data.pgn?.trim()) this.engine.loadPgn(data.pgn);
      else this.engine.load(data.fen);
      this.cachedHistory = this.engine.history();
      this.dialogue.reset();
      const resolved = this.engine.resolve(data.drawPolicy);
      const outcome =
        data.outcome?.kind === "resign" || data.outcome?.kind === "timeout" ? data.outcome : resolved;
      const taken = captures(this.cachedHistory);
      this.state = {
        mode: data.mode,
        difficulty: data.difficulty,
        orientation: data.orientation === "black" ? "black" : "white",
        selected: null,
        legalTargets: [],
        lastMove: this.cachedHistory.at(-1)
          ? { from: this.cachedHistory.at(-1)!.from, to: this.cachedHistory.at(-1)!.to }
          : null,
        checkSquare: this.engine.isCheck() ? this.engine.kingSquare(this.engine.turn()) : null,
        pendingPromotion: null,
        outcome,
        aiThinking: false,
        engineMode: this.ai?.label ?? "off",
        engineNotice: null,
        capturedByWhite: taken.byWhite,
        capturedByBlack: taken.byBlack,
        dialogue: null,
        whiteMs: Math.max(0, data.whiteMs || 0),
        blackMs: Math.max(0, data.blackMs || 0),
        timeControl: data.timeControl,
        stats: data.stats ?? { captures: taken.byWhite.length + taken.byBlack.length, checks: 0, startedAt: this.now() },
        canClaimDraw: !outcome && this.engine.canClaim(data.drawPolicy),
        drawPolicy: data.drawPolicy,
        started: true,
      };
      this.state.stats.captures = taken.byWhite.length + taken.byBlack.length;
      this.state.stats.checks = this.cachedHistory.filter((move) => move.san.includes("+") || move.san.includes("#")).length;
      if (this.state.outcome && !this.state.stats.endedAt) this.state.stats.endedAt = this.now();
      this.publish();
      void this.ensureEngine().then(() => {
        if (!this.state.outcome) void this.maybeAi();
      });
      return true;
    } catch {
      this.storage?.removeItem(SAVE_KEY);
      return false;
    }
  }

  attempt(from: Square, to: Square): "accepted" | "rejected" | "promotion" {
    if (this.inputLocked()) return "rejected";
    if (!this.canControl(this.engine.turn())) return "rejected";
    const moves = this.engine.movesFrom(from).filter((move) => move.to === to);
    if (!moves.length) return "rejected";
    if (moves.some((move) => move.isPromotion())) {
      this.state.pendingPromotion = { from, to, color: this.engine.turn() };
      this.state.selected = null;
      this.state.legalTargets = [];
      this.publish();
      return "promotion";
    }
    this.busy = true;
    void this.presentAfterPlay(from, to, undefined, this.generation);
    return "accepted";
  }

  pointerSquare(square: Square) {
    if (this.inputLocked()) return;
    const piece = this.engine.get(square);
    const turn = this.engine.turn();
    if (this.state.selected) {
      const legal = this.state.legalTargets.some((target) => target.to === square);
      if (legal) {
        this.attempt(this.state.selected, square);
        return;
      }
    }
    if (piece && piece.color === turn && this.canControl(turn)) {
      this.state.selected = square;
      this.state.legalTargets = this.engine.movesFrom(square).map((move) => ({
        to: move.to,
        capture: move.isCapture(),
        promotion: move.isPromotion(),
      }));
      this.publish();
      return;
    }
    this.state.selected = null;
    this.state.legalTargets = [];
    this.publish();
  }

  choosePromotion(piece: PromotionPiece) {
    const pending = this.state.pendingPromotion;
    if (!pending || this.busy) return;
    this.busy = true;
    this.state.pendingPromotion = null;
    void this.presentAfterPlay(pending.from, pending.to, piece, this.generation);
  }

  cancelPromotion() {
    if (!this.state.pendingPromotion || this.busy) return;
    const from = this.state.pendingPromotion.from;
    this.state.pendingPromotion = null;
    this.state.selected = from;
    this.state.legalTargets = this.engine.movesFrom(from).map((move) => ({
      to: move.to,
      capture: move.isCapture(),
      promotion: move.isPromotion(),
    }));
    this.publish();
  }

  undo() {
    if (this.busy) return false;
    this.generation += 1;
    this.ai?.cancel();
    this.state.aiThinking = false;
    const soft = this.state.outcome?.kind === "resign" || this.state.outcome?.kind === "timeout";
    if (soft) {
      this.setOutcome(null);
      this.refreshDerived();
      this.state.dialogue = null;
      this.publish();
      this.save();
      return true;
    }
    if (this.state.mode === "ai") {
      if (this.engine.turn() === "w") {
        this.engine.undo();
        this.engine.undo();
      } else {
        this.engine.undo();
      }
    } else {
      this.engine.undo();
    }
    this.setOutcome(this.engine.resolve(this.state.drawPolicy));
    this.refreshDerived();
    this.state.dialogue = null;
    this.publish();
    this.save();
    return true;
  }

  resign() {
    if (this.state.outcome || this.busy) return;
    const loser: Color = this.state.mode === "ai" ? "w" : this.engine.turn();
    this.generation += 1;
    this.ai?.cancel();
    this.state.aiThinking = false;
    this.setOutcome({ kind: "resign", winner: loser === "w" ? "b" : "w" });
    this.state.selected = null;
    this.state.legalTargets = [];
    this.publish();
    this.save();
  }

  claimDraw() {
    if (this.busy || this.state.outcome || !this.engine.canClaim(this.state.drawPolicy)) return false;
    const info = this.engine.claimInfo();
    this.setOutcome({ kind: info.threefold ? "threefold" : "fifty" });
    this.state.canClaimDraw = false;
    this.state.selected = null;
    this.state.legalTargets = [];
    this.publish();
    this.save();
    return true;
  }

  flip() {
    this.state.orientation = this.state.orientation === "white" ? "black" : "white";
    this.publish();
    this.save();
  }

  setDifficulty(id: DifficultyId) {
    this.state.difficulty = id;
    this.ai?.setDifficulty(id);
    this.publish();
    this.save();
  }

  setDrawPolicy(policy: DrawPolicy) {
    this.state.drawPolicy = policy;
    if (!this.state.outcome || this.state.outcome.kind === "threefold" || this.state.outcome.kind === "fifty") {
      this.setOutcome(this.engine.resolve(policy));
    }
    this.state.canClaimDraw = !this.state.outcome && this.engine.canClaim(policy);
    this.publish();
    this.save();
  }

  advanceClock(ms: number) {
    if (ms <= 0 || !this.clockRunning()) return;
    const turn = this.engine.turn();
    if (turn === "w") this.state.whiteMs -= ms;
    else this.state.blackMs -= ms;
    const remaining = turn === "w" ? this.state.whiteMs : this.state.blackMs;
    if (remaining <= 0) {
      if (turn === "w") this.state.whiteMs = 0;
      else this.state.blackMs = 0;
      this.generation += 1;
      this.ai?.cancel();
      this.state.aiThinking = false;
      this.setOutcome({ kind: "timeout", winner: turn === "w" ? "b" : "w" });
      this.publish();
      this.save();
      return;
    }
    this.publish();
    if (this.now() - this.lastSave > 2000) this.save();
  }

  private blank(options: NewGameOptions): Omit<SessionState, "fen" | "pgn" | "turn" | "history" | "locked"> {
    const clock = timeControlById(options.timeControl);
    return {
      mode: options.mode,
      difficulty: options.difficulty,
      orientation: options.orientation ?? "white",
      selected: null,
      legalTargets: [],
      lastMove: null,
      checkSquare: null,
      pendingPromotion: null,
      outcome: null,
      aiThinking: false,
      engineMode: this.ai?.label ?? "off",
      engineNotice: null,
      capturedByWhite: [],
      capturedByBlack: [],
      dialogue: null,
      whiteMs: clock.baseMs,
      blackMs: clock.baseMs,
      timeControl: options.timeControl,
      stats: { captures: 0, checks: 0, startedAt: this.now() },
      canClaimDraw: false,
      drawPolicy: options.drawPolicy,
      started: true,
    };
  }

  private setOutcome(outcome: Outcome | null) {
    this.state.outcome = outcome;
    if (outcome) {
      if (!this.state.stats.endedAt) this.state.stats.endedAt = this.now();
    } else {
      this.state.stats.endedAt = undefined;
    }
  }

  private inputLocked() {
    return this.busy || this.state.aiThinking || this.state.pendingPromotion !== null || this.state.outcome !== null;
  }

  private canControl(color: Color) {
    if (this.state.outcome) return false;
    if (this.state.mode === "ai") return color === "w";
    return true;
  }

  private clockRunning() {
    return this.state.started && this.state.timeControl !== "none" && !this.state.outcome && !this.busy;
  }

  private async presentAfterPlay(from: Square, to: Square, promotion: PromotionPiece | undefined, gen: number) {
    if (this.generation !== gen) return;
    const move = this.engine.play(from, to, promotion);
    if (!move || this.generation !== gen) {
      if (this.generation === gen) this.busy = false;
      this.publish();
      return;
    }
    await this.presentMove(move, gen);
  }

  private async presentMove(move: Move, gen: number) {
    if (this.generation !== gen) return;
    this.busy = true;
    const control = timeControlById(this.state.timeControl);
    if (control.incrementMs) {
      if (move.color === "w") this.state.whiteMs += control.incrementMs;
      else this.state.blackMs += control.incrementMs;
    }
    this.cachedHistory = this.engine.history();
    this.state.selected = null;
    this.state.legalTargets = [];
    this.state.pendingPromotion = null;
    this.state.lastMove = { from: move.from, to: move.to };
    const givingCheck = this.engine.isCheck();
    this.state.checkSquare = givingCheck ? this.engine.kingSquare(this.engine.turn()) : null;
    this.setOutcome(this.engine.resolve(this.state.drawPolicy));
    this.state.canClaimDraw = !this.state.outcome && this.engine.canClaim(this.state.drawPolicy);
    const taken = captures(this.cachedHistory);
    this.state.capturedByWhite = taken.byWhite;
    this.state.capturedByBlack = taken.byBlack;
    this.state.stats.captures = taken.byWhite.length + taken.byBlack.length;
    this.state.stats.checks = this.cachedHistory.filter((entry) => entry.san.includes("+") || entry.san.includes("#")).length;
    const event = dialogueEvent(move, givingCheck, this.state.outcome);
    const force = event !== "move" && event !== "knight";
    const line = this.dialogue.pick(move.piece, move.color, event, force);
    if (line) this.state.dialogue = line;
    this.publish();
    this.save();
    try {
      await this.hooks?.animate?.(move);
    } catch {
      /* animation failures still leave the authoritative position intact */
    }
    if (this.generation !== gen) return;
    this.busy = false;
    this.publish();
    if (!this.state.outcome) await this.maybeAi();
  }

  private async maybeAi() {
    if (this.state.mode !== "ai" || this.state.outcome || this.engine.turn() !== "b") return;
    if (!this.ai) {
      this.state.engineNotice = "No chess engine is available.";
      this.state.engineMode = "off";
      this.publish();
      return;
    }
    const gen = this.generation;
    this.state.aiThinking = true;
    this.publish();
    try {
      await this.ai.ready();
      if (this.generation !== gen || this.state.outcome) return;
      this.ai.setDifficulty(this.state.difficulty);
      const hold = this.opponentDelayMs > 0 ? wait(this.opponentDelayMs) : Promise.resolve();
      const result = await this.ai.requestMove(this.engine.fen(), gen);
      if (result.token !== gen || this.generation !== gen || this.state.outcome) return;
      await hold;
      if (this.generation !== gen || this.state.outcome || this.engine.turn() !== "b") return;
      let move = this.engine.playUci(result.uci);
      if (!move) {
        const legal = this.engine.legalMoves()[0];
        if (!legal) return;
        move = this.engine.play(legal.from, legal.to, legal.promotion);
      }
      if (!move || this.generation !== gen) return;
      this.state.aiThinking = false;
      await this.presentMove(move, gen);
    } catch (error) {
      if (this.generation !== gen) return;
      const message = error instanceof Error ? error.message : "";
      if (message === "cancelled") return;
      if (this.state.engineMode !== "fallback") {
        this.useFallback();
        await this.maybeAi();
      }
    } finally {
      if (this.generation === gen && this.state.aiThinking) {
        this.state.aiThinking = false;
        this.publish();
      }
    }
  }

  private async ensureEngine() {
    if (this.state.mode !== "ai" || !this.ai) return;
    try {
      await this.ai.ready();
      this.ai.setDifficulty(this.state.difficulty);
      this.state.engineMode = this.ai.label;
      this.state.engineNotice = null;
      this.publish();
    } catch {
      this.useFallback();
    }
  }

  private useFallback() {
    this.ai?.dispose();
    this.ai = this.fallback;
    this.state.engineMode = "fallback";
    this.state.engineNotice = "Stockfish did not start. A weaker local opponent is standing in.";
    this.publish();
  }

  private refreshDerived() {
    this.cachedHistory = this.engine.history();
    const taken = captures(this.cachedHistory);
    this.state.capturedByWhite = taken.byWhite;
    this.state.capturedByBlack = taken.byBlack;
    this.state.stats.captures = taken.byWhite.length + taken.byBlack.length;
    this.state.stats.checks = this.cachedHistory.filter((move) => move.san.includes("+") || move.san.includes("#")).length;
    this.state.lastMove = this.cachedHistory.at(-1)
      ? { from: this.cachedHistory.at(-1)!.from, to: this.cachedHistory.at(-1)!.to }
      : null;
    this.state.checkSquare = this.engine.isCheck() ? this.engine.kingSquare(this.engine.turn()) : null;
    this.state.canClaimDraw = !this.state.outcome && this.engine.canClaim(this.state.drawPolicy);
    this.state.selected = null;
    this.state.legalTargets = [];
    this.state.pendingPromotion = null;
  }

  private snapshot(): SessionState {
    return {
      ...this.state,
      legalTargets: [...this.state.legalTargets],
      capturedByWhite: [...this.state.capturedByWhite],
      capturedByBlack: [...this.state.capturedByBlack],
      fen: this.engine.fen(),
      pgn: this.engine.pgn(),
      turn: this.engine.turn(),
      history: this.cachedHistory,
      locked: this.busy || this.state.aiThinking || this.state.pendingPromotion !== null,
    };
  }

  private publish() {
    const snap = this.snapshot();
    for (const listener of this.listeners) listener(snap);
  }

  private save() {
    if (!this.storage || !this.state.started) return;
    const data: SaveData = {
      version: 1,
      mode: this.state.mode,
      difficulty: this.state.difficulty,
      pgn: this.engine.pgn(),
      fen: this.engine.fen(),
      orientation: this.state.orientation,
      whiteMs: this.state.whiteMs,
      blackMs: this.state.blackMs,
      timeControl: this.state.timeControl,
      outcome: this.state.outcome,
      stats: this.state.stats,
      drawPolicy: this.state.drawPolicy,
    };
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* Storage can be unavailable in private windows. The match still plays. */
    }
    this.lastSave = this.now();
  }
}
