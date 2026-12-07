import { useEffect, useMemo, useRef, useState } from "react";
import { ChessBoard } from "@/components/ChessBoard";
import { GameOverDialog } from "@/components/dialogs/GameOverDialog";
import { PromotionDialog } from "@/components/dialogs/PromotionDialog";
import { characterAssets, pieceTextures } from "@/config/assets";
import { difficulties, formatClock } from "@/config/game";
import { characterProfiles } from "@/data/characterProfiles";
import { audioManager } from "@/game/audio/AudioManager";
import { voiceForPiece, type VoiceId } from "@/game/audio/voices";
import { gameActions, useGame } from "@/stores/gameStore";
import { useAudio } from "@/stores/audioStore";
import { useSettings } from "@/stores/settingsStore";
import type { Move } from "chess.js";
import type { GameMode, PieceSymbol } from "@/types/game";
import { pieceKey } from "@/config/assets";

const PIECE_ORDER: PieceSymbol[] = ["q", "r", "b", "n", "p"];
const PROFILE_BY_PIECE: Record<PieceSymbol, (typeof characterProfiles)[number] | undefined> = {
  k: characterProfiles[0],
  q: characterProfiles[1],
  n: characterProfiles[2],
  b: characterProfiles[3],
  r: characterProfiles[4],
  p: characterProfiles[5],
};

function voiceForMove(move: Move): VoiceId | null {
  if (!move.isCapture()) return null;
  if (move.color === "w") return voiceForPiece(move.promotion ?? move.piece, "capture");
  return move.captured ? voiceForPiece(move.captured, "dead") : null;
}

function sortCaptured(pieces: PieceSymbol[]) {
  return [...pieces].sort((a, b) => PIECE_ORDER.indexOf(a) - PIECE_ORDER.indexOf(b));
}

export function GameScreen({ onMenu, onRestart }: { onMenu: () => void; onRestart: (mode: GameMode) => void }) {
  const state = useGame();
  const audio = useAudio();
  const settings = useSettings();
  const [confirm, setConfirm] = useState<null | "resign" | "new" | "menu">(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const heard = useRef(false);
  const historyRef = useRef<HTMLDivElement>(null);

  const lastMove = state.history.at(-1);
  useEffect(() => {
    if (!heard.current) {
      heard.current = true;
      return;
    }
    if (!lastMove) return;
    const voice = voiceForMove(lastMove);
    if (voice) audioManager.playVoice(voice);
  }, [state.history.length, lastMove]);

  useEffect(() => {
    historyRef.current?.scrollTo({ top: historyRef.current.scrollHeight });
  }, [state.history.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) return;
      if (event.key === "Escape") gameActions.cancelPromotion();
      if (event.key.toLowerCase() === "z" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        gameActions.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rows = useMemo(() => {
    const pairs = [];
    for (let index = 0; index < state.history.length; index += 2) {
      pairs.push({
        n: index / 2 + 1,
        white: state.history[index]?.san ?? "",
        black: state.history[index + 1]?.san ?? "",
      });
    }
    return pairs;
  }, [state.history]);

  const status = state.outcome
    ? "Match over"
    : state.pendingPromotion
      ? "Choose a promotion"
      : state.aiThinking
        ? "The obsidian court is thinking…"
        : state.checkSquare
          ? "Check"
          : state.turn === "w"
            ? state.mode === "ai" ? "Your move" : "White to move"
            : state.mode === "ai" ? "Court to move" : "Black to move";

  const difficulty = difficulties.find((entry) => entry.id === state.difficulty);
  const speaker = state.dialogue ? PROFILE_BY_PIECE[state.dialogue.piece] : characterProfiles[0];

  async function copyFen() {
    try {
      await navigator.clipboard.writeText(state.fen);
      setCopied("FEN copied");
    } catch {
      setCopied(state.fen);
    }
    window.setTimeout(() => setCopied(""), 1800);
  }

  function exportPgn() {
    const blob = new Blob([state.pgn || "*"], { type: "application/x-chess-pgn" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rajyam.pgn";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="game-screen">
      <header className="topbar">
        <button className="brand" onClick={() => setConfirm("menu")}>RAJYAM</button>
        <p className="status" role="status" aria-live="polite">{status}</p>
        <div className="top-actions">
          <button className="btn btn-ghost tiny" onClick={() => audio.toggleMuted()}>{audio.muted ? "Sound off" : "Sound on"}</button>
          <button className="btn btn-ghost tiny" onClick={() => settings.setCinematic(!settings.cinematic)}>{settings.cinematic ? "Cinema on" : "Cinema off"}</button>
        </div>
      </header>
      <div className="play-grid">
        <aside className="panel side side-opponent">
          <div className="who">
            <img src="/assets/opponent/king.svg" alt="" />
            <div>
              <p className="eyebrow">Black</p>
              <h2>Obsidian Court</h2>
              {state.mode === "ai" && <p className="hint">{difficulty?.label} · {state.engineMode === "fallback" ? "Local fallback" : "Stockfish"}</p>}
            </div>
          </div>
          {state.timeControl !== "none" && <p className={`clock ${state.turn === "b" && !state.outcome ? "clock-live" : ""}`}>{formatClock(state.blackMs)}</p>}
          <Captured label="Taken from you" pieces={sortCaptured(state.capturedByBlack)} color="w" />
          {state.engineNotice && <p className="hint">{state.engineNotice}</p>}
        </aside>
        <section className="board-slot">
          <ChessBoard />
          {state.dialogue && speaker && (
            <div className="speech" key={state.dialogue.nonce}>
              <img src={state.dialogue.color === "w" ? speaker.image : pieceTextures[pieceKey(state.dialogue.color, state.dialogue.piece)]} alt="" />
              <p>{state.dialogue.text}</p>
            </div>
          )}
        </section>
        <aside className="panel side side-player">
          <div className="who">
            <img src={characterAssets.wK.src} alt="" />
            <div>
              <p className="eyebrow">White</p>
              <h2>{state.mode === "ai" ? "Your court" : "White court"}</h2>
              <p className="hint">{state.mode === "practice" ? "Practice" : state.mode === "local" ? "Local duel" : "Versus the court"}</p>
            </div>
          </div>
          {state.timeControl !== "none" && <p className={`clock ${state.turn === "w" && !state.outcome ? "clock-live" : ""}`}>{formatClock(state.whiteMs)}</p>}
          <Captured label="Your spoils" pieces={sortCaptured(state.capturedByWhite)} color="b" />
          <div className="history-block">
            <button className="history-toggle" onClick={() => setHistoryOpen((open) => !open)}>
              Move history {historyOpen ? "–" : "+"}
            </button>
            <div className={`history ${historyOpen ? "open" : ""}`} ref={historyRef}>
              {rows.length === 0 && <p className="hint">The first move is still yours.</p>}
              {rows.map((row) => (
                <p key={row.n}><span>{row.n}.</span> {row.white} <em>{row.black}</em></p>
              ))}
            </div>
          </div>
          <div className="action-grid">
            <button className="btn btn-ghost tiny" onClick={() => gameActions.undo()} disabled={state.locked}>Undo</button>
            <button className="btn btn-ghost tiny" onClick={() => gameActions.flip()}>Flip</button>
            <button className="btn btn-ghost tiny" onClick={() => setConfirm("resign")} disabled={Boolean(state.outcome)}>Resign</button>
            <button className="btn btn-ghost tiny" onClick={() => setConfirm("new")}>New</button>
            <button className="btn btn-ghost tiny" onClick={() => void copyFen()}>Copy FEN</button>
            <button className="btn btn-ghost tiny" onClick={exportPgn}>Export PGN</button>
            {state.canClaimDraw && <button className="btn btn-gold tiny" onClick={() => gameActions.claimDraw()}>Claim draw</button>}
          </div>
          {copied && <p className="hint">{copied}</p>}
        </aside>
      </div>
      {state.pendingPromotion && <PromotionDialog color={state.pendingPromotion.color} />}
      {state.outcome && <GameOverDialog state={state} onAgain={() => onRestart(state.mode)} onMenu={onMenu} />}
      {confirm && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal">
            <h2>{confirm === "resign" ? "Abdicate the throne?" : confirm === "new" ? "Start a new match?" : "Leave this match?"}</h2>
            <p className="lede">The current position stays saved on this device until a new game replaces it.</p>
            <div className="modal-actions">
              <button className="btn btn-gold" onClick={() => {
                if (confirm === "resign") gameActions.resign();
                if (confirm === "new") onRestart(state.mode);
                if (confirm === "menu") onMenu();
                setConfirm(null);
              }}>{confirm === "resign" ? "Resign" : "Continue"}</button>
              <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Stay</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Captured({ label, pieces, color }: { label: string; pieces: PieceSymbol[]; color: "w" | "b" }) {
  return (
    <div className="captured">
      <p className="hint">{label}</p>
      <div>
        {pieces.map((piece, index) => (
          <img key={`${piece}-${index}`} src={pieceTextures[pieceKey(color, piece)]} alt="" />
        ))}
      </div>
    </div>
  );
}
