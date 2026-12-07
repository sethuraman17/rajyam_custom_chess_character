import { difficultyById } from "@/config/game";
import type { DifficultyId } from "@/types/game";
import type { ChessAi } from "@/game/ai/ChessAi";

interface Job {
  fen: string;
  token: number;
  depth: number;
  movetime: number;
  resolve: (result: { token: number; uci: string }) => void;
  reject: (error: Error) => void;
}

/**
 * UCI client for the single-threaded Stockfish 19 lite worker.
 * The worker and wasm are copied to public/engine by scripts/setup-engine.mjs.
 */
export class StockfishClient implements ChessAi {
  readonly label = "stockfish" as const;
  private worker: Worker | null = null;
  private boot: Promise<void> | null = null;
  private failed: Error | null = null;
  private sawUciOk = false;
  private sawReady = false;
  private readyWaiters: Array<() => void> = [];
  private searching = false;
  private active: Job | null = null;
  private desired: Job | null = null;
  private difficulty: DifficultyId = "casual";
  private disposed = false;

  ready() {
    if (this.failed) return Promise.reject(this.failed);
    if (!this.boot) this.boot = this.handshake();
    return this.boot;
  }

  setDifficulty(id: DifficultyId) {
    this.difficulty = id;
    if (this.sawUciOk) this.send(`setoption name Skill Level value ${difficultyById(id).skill}`);
  }

  requestMove(fen: string, token: number) {
    const setting = difficultyById(this.difficulty);
    return new Promise<{ token: number; uci: string }>((resolve, reject) => {
      if (this.disposed || this.failed) {
        reject(this.failed ?? new Error("Stockfish is stopped"));
        return;
      }
      if (this.desired) this.desired.reject(new Error("cancelled"));
      this.desired = { fen, token, depth: setting.depth, movetime: setting.movetime, resolve, reject };
      this.pump();
    });
  }

  cancel() {
    if (this.desired) {
      this.desired.reject(new Error("cancelled"));
      this.desired = null;
    }
    if (this.active) {
      this.active.reject(new Error("cancelled"));
      this.active = null;
    }
    if (this.searching) this.send("stop");
  }

  dispose() {
    this.disposed = true;
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }

  private handshake() {
    return new Promise<void>((resolve, reject) => {
      try {
        const url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`;
        this.worker = new Worker(url);
      } catch (error) {
        this.failed = error instanceof Error ? error : new Error("Worker unavailable");
        reject(this.failed);
        return;
      }
      const timeout = window.setTimeout(() => {
        this.fail(new Error("Stockfish timed out during startup"), reject);
      }, 20000);
      this.worker.onerror = () => {
        window.clearTimeout(timeout);
        this.fail(new Error("Stockfish worker failed to load"), reject);
      };
      this.worker.onmessage = (event: MessageEvent) => {
        const raw = typeof event.data === "string" ? event.data : "";
        for (const line of raw.split("\n")) {
          const text = line.trim();
          if (!text) continue;
          if (text === "uciok") this.sawUciOk = true;
          if (text === "readyok") {
            this.sawReady = true;
            const waiters = this.readyWaiters;
            this.readyWaiters = [];
            waiters.forEach((waiter) => waiter());
          }
          if (text.startsWith("bestmove")) this.onBestMove(text);
        }
      };
      const finish = () => {
        window.clearTimeout(timeout);
        this.setDifficulty(this.difficulty);
        this.send("isready");
        this.waitReady()
          .then(() => {
            this.send("ucinewgame");
            resolve();
          })
          .catch((error: Error) => {
            this.fail(error, reject);
          });
      };
      const poll = window.setInterval(() => {
        if (this.sawUciOk) {
          window.clearInterval(poll);
          finish();
        }
      }, 30);
      this.send("uci");
    });
  }

  private fail(error: Error, reject: (error: Error) => void) {
    this.failed = error;
    this.worker?.terminate();
    this.worker = null;
    this.desired?.reject(error);
    this.active?.reject(error);
    this.desired = null;
    this.active = null;
    reject(error);
  }

  private waitReady() {
    if (this.sawReady) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.readyWaiters.push(resolve);
    });
  }

  private send(command: string) {
    this.worker?.postMessage(command);
  }

  private pump() {
    if (this.searching) {
      this.send("stop");
      return;
    }
    const job = this.desired;
    if (!job || this.disposed) return;
    this.desired = null;
    this.active = job;
    this.searching = true;
    this.sawReady = false;
    this.send(`position fen ${job.fen}`);
    this.send(`go depth ${job.depth} movetime ${job.movetime}`);
  }

  private onBestMove(line: string) {
    this.searching = false;
    const job = this.active;
    this.active = null;
    const uci = line.split(/\s+/)[1] ?? "";
    if (job && this.desired === null) {
      if (!uci || uci === "(none)") job.reject(new Error("Stockfish returned no move"));
      else job.resolve({ token: job.token, uci });
    } else if (job && this.desired) {
      job.reject(new Error("cancelled"));
    }
    if (this.desired) this.pump();
  }
}
