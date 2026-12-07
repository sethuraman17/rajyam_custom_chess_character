import type { Color, PieceSymbol } from "chess.js";
import { dialogues } from "@/data/dialogues";
import type { DialogueEvent, DialogueLine } from "@/types/game";

const QUIET = new Set<DialogueEvent>(["move", "knight"]);

export class DialogueManager {
  private lastAt = new Map<string, number>();
  private nonce = 0;

  constructor(
    private now: () => number = () => Date.now(),
    private rng: () => number = Math.random,
  ) {}

  reset() {
    this.lastAt.clear();
  }

  pick(piece: PieceSymbol, color: Color, event: DialogueEvent, force = false): DialogueLine | null {
    const lines = dialogues[piece][event] ?? (event === "knight" ? dialogues[piece].move : undefined);
    if (!lines?.length) return null;
    if (!force && QUIET.has(event) && this.rng() > 0.42) return null;
    const stamp = this.now();
    const previous = this.lastAt.get(piece) ?? 0;
    const cooldown = force || event === "victory" || event === "defeat" ? 0 : QUIET.has(event) ? 8000 : 2500;
    if (previous > 0 && stamp - previous < cooldown) return null;
    this.lastAt.set(piece, stamp);
    const text = lines[Math.floor(this.rng() * lines.length) % lines.length];
    this.nonce += 1;
    return { piece, color, text, nonce: this.nonce };
  }
}
