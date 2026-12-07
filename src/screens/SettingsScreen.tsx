import { difficulties, timeControls } from "@/config/game";
import { gameActions } from "@/stores/gameStore";
import { useAudio } from "@/stores/audioStore";
import { useSettings } from "@/stores/settingsStore";
import type { DifficultyId, GraphicsQuality, TimeControlId } from "@/types/game";

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const settings = useSettings();
  const audio = useAudio();
  return (
    <main className="page">
      <header className="page-head">
        <button className="btn btn-ghost" onClick={onBack}>Back</button>
        <div>
          <p className="eyebrow">Preferences</p>
          <h1>Settings</h1>
        </div>
      </header>
      <div className="settings-grid">
        <section className="panel">
          <h2>Sound</h2>
          <label>Master <input type="range" min={0} max={1} step={0.01} value={audio.master} onChange={(event) => audio.setMaster(Number(event.target.value))} /></label>
          <label>Ambience <input type="range" min={0} max={1} step={0.01} value={audio.music} onChange={(event) => audio.setMusic(Number(event.target.value))} /></label>
          <label>Effects <input type="range" min={0} max={1} step={0.01} value={audio.sfx} onChange={(event) => audio.setSfx(Number(event.target.value))} /></label>
          <label>Dialogue chimes <input type="range" min={0} max={1} step={0.01} value={audio.dialogue} onChange={(event) => audio.setDialogue(Number(event.target.value))} /></label>
          <button className="btn btn-ghost" onClick={() => audio.toggleMuted()}>{audio.muted ? "Unmute" : "Mute"}</button>
          <p className="hint">No voice recordings are bundled. Dialogue is text, with a soft chime.</p>
        </section>
        <section className="panel">
          <h2>Picture</h2>
          <label>Graphics
            <select value={settings.graphics} onChange={(event) => settings.setGraphics(event.target.value as GraphicsQuality)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={settings.cinematic} onChange={(event) => settings.setCinematic(event.target.checked)} /> Cinematic movement</label>
          <label className="check"><input type="checkbox" checked={settings.reducedMotion} onChange={(event) => settings.setReducedMotion(event.target.checked)} /> Reduce motion</label>
          <p className="hint">Graphics quality changes canvas resolution, particle density and impact effects.</p>
        </section>
        <section className="panel">
          <h2>Match</h2>
          <label>Difficulty
            <select
              value={settings.difficulty}
              onChange={(event) => {
                const difficulty = event.target.value as DifficultyId;
                settings.setDifficulty(difficulty);
                gameActions.setDifficulty(difficulty);
              }}
            >
              {difficulties.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
          </label>
          <label>Clock for the next game
            <select value={settings.timeControl} onChange={(event) => settings.setTimeControl(event.target.value as TimeControlId)}>
              {timeControls.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={settings.drawPolicy.autoThreefold} onChange={(event) => {
            const drawPolicy = { ...settings.drawPolicy, autoThreefold: event.target.checked };
            settings.setDrawPolicy(drawPolicy);
            gameActions.setDrawPolicy(drawPolicy);
          }} /> Automatic threefold draw</label>
          <label className="check"><input type="checkbox" checked={settings.drawPolicy.autoFiftyMove} onChange={(event) => {
            const drawPolicy = { ...settings.drawPolicy, autoFiftyMove: event.target.checked };
            settings.setDrawPolicy(drawPolicy);
            gameActions.setDrawPolicy(drawPolicy);
          }} /> Automatic fifty-move draw</label>
          <p className="hint">When a draw is not automatic, claim it from the board.</p>
        </section>
      </div>
    </main>
  );
}
