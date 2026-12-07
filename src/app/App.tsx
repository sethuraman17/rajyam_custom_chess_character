import { useEffect, useState } from "react";
import { CharacterGallery } from "@/screens/CharacterGallery";
import { GameScreen } from "@/screens/GameScreen";
import { MainMenu } from "@/screens/MainMenu";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { audioManager } from "@/game/audio/AudioManager";
import { gameActions } from "@/stores/gameStore";
import { useAudio } from "@/stores/audioStore";
import { useSettings } from "@/stores/settingsStore";
import type { GameMode, ScreenId } from "@/types/game";

export function App() {
  const [screen, setScreen] = useState<ScreenId>("menu");
  const settings = useSettings();
  const audio = useAudio();

  useEffect(() => {
    audioManager.apply(audio);
  }, [audio]);

  useEffect(() => {
    document.documentElement.dataset.motion = settings.reducedMotion ? "reduce" : "full";
  }, [settings.reducedMotion]);

  useEffect(() => {
    const unlock = () => audioManager.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  function start(mode: GameMode) {
    audioManager.unlock();
    audioManager.playVoice("game_start");
    gameActions.newGame({
      mode,
      difficulty: settings.difficulty,
      timeControl: mode === "practice" ? "none" : settings.timeControl,
      drawPolicy: settings.drawPolicy,
    });
    setScreen("game");
  }

  return (
    <>
      {screen === "menu" && <MainMenu onPlay={start} onNavigate={setScreen} />}
      {screen === "game" && <GameScreen onMenu={() => setScreen("menu")} onRestart={start} />}
      {screen === "gallery" && <CharacterGallery onBack={() => setScreen("menu")} />}
      {screen === "settings" && <SettingsScreen onBack={() => setScreen("menu")} />}
    </>
  );
}
