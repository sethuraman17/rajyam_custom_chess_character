import { characterProfiles } from "@/data/characterProfiles";
import { gameActions } from "@/stores/gameStore";
import type { GameMode } from "@/types/game";

export function MainMenu({
  onPlay,
  onNavigate,
}: {
  onPlay: (mode: GameMode) => void;
  onNavigate: (screen: "gallery" | "settings" | "game") => void;
}) {
  const canContinue = gameActions.hasSave();
  return (
    <main className="menu-screen">
      <div className="menu-copy">
        <p className="eyebrow">Royal Battle Chess</p>
        <h1>RAJYAM</h1>
        <p className="lede">
          Six familiar faces hold the white court. Across the marble, an obsidian army is already seated.
        </p>
        <div className="menu-actions">
          {canContinue && (
            <button className="btn btn-gold" onClick={() => (gameActions.loadSave() ? onNavigate("game") : onPlay("ai"))}>
              Continue the match
            </button>
          )}
          <button className="btn btn-gold" onClick={() => onPlay("ai")}>Play against the court</button>
          <button className="btn btn-ghost" onClick={() => onPlay("local")}>Local duel</button>
          <button className="btn btn-ghost" onClick={() => onPlay("practice")}>Practice, no clock</button>
          <button className="btn btn-ghost" onClick={() => onNavigate("gallery")}>Character gallery</button>
          <button className="btn btn-ghost" onClick={() => onNavigate("settings")}>Settings</button>
        </div>
      </div>
      <div className="roster" aria-hidden="true">
        {characterProfiles.map((profile) => (
          <figure key={profile.id} className={`roster-card roster-${profile.id}`}>
            <img src={profile.image} alt="" />
            <figcaption>{profile.role}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}
