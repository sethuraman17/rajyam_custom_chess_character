import { useEffect, useRef, useState } from "react";
import type { Color, Move, PieceSymbol, Square } from "chess.js";
import { BoardStage } from "@/game/rendering/BoardStage";
import { audioManager } from "@/game/audio/AudioManager";
import { characterProfiles, type CharacterProfile } from "@/data/characterProfiles";
import type { VoiceId } from "@/game/audio/voices";
import type { SessionState } from "@/types/game";
import { useSettings } from "@/stores/settingsStore";

interface Beat {
  fen: string;
  move: Move;
  voice: VoiceId;
}

function scriptedMove(color: Color, piece: PieceSymbol, from: Square, to: Square, capture: boolean): Move {
  return {
    color,
    piece,
    from,
    to,
    san: capture ? "x" : "",
    flags: "",
    lan: `${from}${to}`,
    before: "",
    after: "",
    isCapture: () => capture,
    isEnPassant: () => false,
    isKingsideCastle: () => false,
    isQueensideCastle: () => false,
    isPromotion: () => false,
    isBigPawn: () => false,
  } as Move;
}

function beat(color: Color, piece: PieceSymbol, fen: string, from: Square, to: Square, voice: VoiceId, capture = true): Beat {
  return { fen, move: scriptedMove(color, piece, from, to, capture), voice };
}

const DUELS: Record<CharacterProfile["id"], { attack: Beat; fall: Beat }> = {
  pawn: {
    attack: beat("w", "p", "8/8/8/3p4/4P3/8/8/8", "e4", "d5", "pawn_capture"),
    fall: beat("b", "p", "8/8/8/3p4/4P3/8/8/8", "d5", "e4", "pawn_dead"),
  },
  knight: {
    attack: beat("w", "n", "8/8/8/3p4/8/2N5/8/8", "c3", "d5", "knight_capture"),
    fall: beat("b", "n", "8/8/8/3n4/8/2N5/8/8", "d5", "c3", "knight_dead"),
  },
  bishop: {
    attack: beat("w", "b", "8/8/8/6p1/8/8/8/2B5", "c1", "g5", "bishop_capture"),
    fall: beat("b", "b", "8/5b2/8/8/2B5/8/8/8", "f7", "c4", "bishop_dead"),
  },
  rook: {
    attack: beat("w", "r", "8/8/8/8/p7/8/8/R7", "a1", "a4", "rook_capture"),
    fall: beat("b", "r", "8/8/8/8/R6r/8/8/8", "h4", "a4", "rook_dead"),
  },
  queen: {
    attack: beat("w", "q", "8/8/8/7p/8/8/8/3Q4", "d1", "h5", "queen_capture"),
    fall: beat("b", "q", "8/8/8/7q/8/8/8/3Q4", "h5", "d1", "queen_dead"),
  },
  king: {
    attack: beat("w", "k", "8/8/8/3p4/4K3/8/8/8", "e4", "d5", "king_capture"),
    fall: beat("b", "q", "4q3/8/8/8/8/8/8/4K3", "e8", "e2", "check", false),
  },
};

function preview(fen: string): SessionState {
  return {
    fen,
    pgn: "",
    turn: "w",
    mode: "practice",
    difficulty: "casual",
    orientation: "white",
    selected: null,
    legalTargets: [],
    lastMove: null,
    checkSquare: null,
    pendingPromotion: null,
    outcome: null,
    locked: true,
    aiThinking: false,
    engineMode: "off",
    engineNotice: null,
    history: [],
    capturedByWhite: [],
    capturedByBlack: [],
    dialogue: null,
    whiteMs: 0,
    blackMs: 0,
    timeControl: "none",
    stats: { captures: 0, checks: 0, startedAt: 0 },
    canClaimDraw: false,
    drawPolicy: { autoThreefold: true, autoFiftyMove: true },
    started: true,
  };
}

export function GalleryDuel({ characterId }: { characterId: CharacterProfile["id"] }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<BoardStage | null>(null);
  const readyRef = useRef(false);
  const tokenRef = useRef(0);
  const idRef = useRef(characterId);
  const reduced = useSettings((state) => state.reducedMotion);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState<"attack" | "fall" | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const stage = new BoardStage();
    stageRef.current = stage;
    stage.setPresentation({ cinematic: true, reduced, quality: "medium" });
    let cancel = false;
    stage.onReady = () => {
      if (cancel) return;
      readyRef.current = true;
      setReady(true);
      stage.apply(preview(DUELS[idRef.current].attack.fen));
    };
    void stage.mount(host, "medium");
    return () => {
      cancel = true;
      readyRef.current = false;
      setReady(false);
      stage.destroy();
      stageRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    idRef.current = characterId;
    const stage = stageRef.current;
    if (!ready || !stage) return;
    tokenRef.current += 1;
    stage.interrupt();
    stage.apply(preview(DUELS[characterId].attack.fen));
    setPlaying(null);
  }, [characterId, ready]);

  async function play(kind: "attack" | "fall") {
    const stage = stageRef.current;
    if (!readyRef.current || !stage) return;
    const token = ++tokenRef.current;
    const scene = DUELS[characterId][kind];
    setPlaying(kind);
    stage.interrupt();
    stage.apply(preview(scene.fen));
    audioManager.unlock();
    audioManager.playVoice(scene.voice);
    await stage.animate(scene.move);
    if (token !== tokenRef.current) return;
    setPlaying(kind);
  }

  return (
    <div className="voice-scene">
      <div className="gallery-board" ref={hostRef} aria-hidden="true" />
      <div>
        <p className="eyebrow">{characterProfiles.find((profile) => profile.id === characterId)?.role}</p>
        <h3>On the board</h3>
        <div className="voice-actions">
          <button className={playing === "attack" ? "btn btn-gold" : "btn btn-ghost"} disabled={!ready} onClick={() => void play("attack")}>
            Attacking
          </button>
          <button className={playing === "fall" ? "btn btn-gold" : "btn btn-ghost"} disabled={!ready} onClick={() => void play("fall")}>
            Getting attacked
          </button>
        </div>
        <p className="voice-caption">
          {playing === "attack" && "They take the piece in front of them."}
          {playing === "fall" && characterId === "king" && "The king is checked. A king is never taken."}
          {playing === "fall" && characterId !== "king" && "The obsidian piece takes them."}
          {!playing && "The board is set. Play either moment."}
        </p>
      </div>
    </div>
  );
}
