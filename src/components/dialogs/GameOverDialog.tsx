import type { Outcome, SessionState } from "@/types/game";
import { characterProfiles } from "@/data/characterProfiles";

function copyFor(outcome: Outcome, mode: SessionState["mode"]) {
  if (outcome.kind === "checkmate" && outcome.winner === "w") {
    return {
      tone: "win",
      title: "The kingdom stands",
      body: "Checkmate. The obsidian court has left the floor.",
      image: characterProfiles[1].image,
    };
  }
  if (outcome.kind === "checkmate" && outcome.winner === "b") {
    return {
      tone: "loss",
      title: "The crown dropped the call",
      body: "Hello, konjam urgent ah help venum! That was checkmate.",
      image: characterProfiles[0].image,
    };
  }
  if (outcome.kind === "resign") {
    const playerLost = mode === "ai" || outcome.winner === "b";
    return playerLost
      ? { tone: "loss", title: "The throne is vacated", body: "Resignation accepted. The phone is still ringing.", image: characterProfiles[0].image }
      : { tone: "win", title: "The court withdraws", body: "Black resigns. The kingdom stays yours.", image: characterProfiles[1].image };
  }
  if (outcome.kind === "timeout" && outcome.winner === "w") {
    return { tone: "win", title: "Time ran out on the court", body: "The flag fell. The kingdom keeps the clock.", image: characterProfiles[4].image };
  }
  if (outcome.kind === "timeout") {
    return { tone: "loss", title: "The hourglass won", body: "Your flag fell before the crown did.", image: characterProfiles[0].image };
  }
  const titles: Record<string, string> = {
    stalemate: "Stalemate",
    insufficient: "Not enough left to fight",
    threefold: "The same song, three times",
    fifty: "Fifty quiet moves",
  };
  return {
    tone: "draw",
    title: titles[outcome.kind] ?? "Drawn",
    body: "The match is drawn. Nobody takes the throne today.",
    image: characterProfiles[3].image,
  };
}

export function GameOverDialog({
  state,
  onAgain,
  onMenu,
}: {
  state: SessionState;
  onAgain: () => void;
  onMenu: () => void;
}) {
  if (!state.outcome) return null;
  const copy = copyFor(state.outcome, state.mode);
  const elapsed = Math.max(0, (state.stats.endedAt ?? state.stats.startedAt) - state.stats.startedAt);
  const seconds = Math.round(elapsed / 1000);
  const duration = seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return (
    <div className={`overlay tone-${copy.tone}`} role="dialog" aria-modal="true" aria-labelledby="over-title">
      <div className="modal over-modal">
        <img className="over-portrait" src={copy.image} alt="" />
        <p className="eyebrow">{copy.tone === "draw" ? "Draw" : copy.tone === "win" ? "Victory" : "Defeat"}</p>
        <h2 id="over-title">{copy.title}</h2>
        <p className="lede">{copy.body}</p>
        <dl className="stats">
          <div><dt>Moves</dt><dd>{state.history.length}</dd></div>
          <div><dt>Captures</dt><dd>{state.stats.captures}</dd></div>
          <div><dt>Checks</dt><dd>{state.stats.checks}</dd></div>
          <div><dt>Time</dt><dd>{duration}</dd></div>
        </dl>
        <div className="modal-actions">
          <button className="btn btn-gold" onClick={onAgain}>Play again</button>
          <button className="btn btn-ghost" onClick={onMenu}>Return to court</button>
        </div>
      </div>
    </div>
  );
}
