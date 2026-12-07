import { Howl, Howler } from "howler";
import { ambienceLoop, noiseBurst, tone } from "@/game/audio/synth";
import { voiceSources, type VoiceId } from "@/game/audio/voices";

export interface AudioLevels {
  master: number;
  music: number;
  sfx: number;
  dialogue: number;
  muted: boolean;
}

const silent: AudioLevels = { master: 0.8, music: 0.35, sfx: 0.7, dialogue: 0.8, muted: false };

class AudioManager {
  private sounds = new Map<string, Howl>();
  private voices = new Map<VoiceId, Howl>();
  private activeVoice: Howl | null = null;
  private followVoice: VoiceId | null = null;
  private ambience: Howl | null = null;
  private levels: AudioLevels = silent;
  private unlocked = false;
  private built = false;

  unlock() {
    this.unlocked = true;
    this.ensure();
    const ctx = Howler.ctx;
    if (ctx && ctx.state === "suspended") void ctx.resume();
    if (this.levels.music > 0 && !this.levels.muted) this.ambience?.play();
  }

  apply(levels: AudioLevels) {
    this.levels = levels;
    Howler.volume(levels.muted ? 0 : levels.master);
    this.ambience?.volume(levels.music);
    if (this.unlocked && levels.music > 0 && !levels.muted) this.ambience?.play();
    if (levels.muted || levels.music <= 0) this.ambience?.pause();
  }

  play(name: "move" | "capture" | "knight" | "check" | "victory" | "defeat" | "ui" | "dialogue") {
    if (!this.unlocked || this.levels.muted) return;
    this.ensure();
    const sound = this.sounds.get(name);
    if (!sound) return;
    const channel = name === "dialogue" ? this.levels.dialogue : this.levels.sfx;
    sound.volume(channel);
    sound.play();
  }

  playVoice(name: VoiceId, follow?: VoiceId) {
    if (!this.unlocked || this.levels.muted || this.levels.dialogue <= 0) return;
    this.ensure();
    const sound = this.voices.get(name);
    if (!sound) return;
    this.activeVoice?.stop();
    this.followVoice = follow ?? null;
    this.activeVoice = sound;
    sound.volume(this.levels.dialogue);
    sound.play();
  }

  stopVoice() {
    this.followVoice = null;
    this.activeVoice?.stop();
    this.activeVoice = null;
  }

  private ensure() {
    if (this.built || typeof window === "undefined") return;
    this.built = true;
    const bank: Record<string, string> = {
      move: tone({ frequency: 180, duration: 0.09, type: "triangle", volume: 0.25, slide: -40 }),
      capture: tone({ frequency: 320, duration: 0.16, type: "square", volume: 0.12, slide: -180 }),
      knight: noiseBurst(0.16, 0.08),
      check: tone({ frequency: 520, duration: 0.2, type: "sine", volume: 0.18, slide: 80 }),
      victory: tone({ frequency: 392, duration: 0.55, type: "triangle", volume: 0.2, slide: 180 }),
      defeat: tone({ frequency: 240, duration: 0.5, type: "sine", volume: 0.18, slide: -120 }),
      ui: tone({ frequency: 660, duration: 0.05, type: "sine", volume: 0.12 }),
      dialogue: tone({ frequency: 480, duration: 0.07, type: "sine", volume: 0.1, slide: 30 }),
    };
    for (const [name, src] of Object.entries(bank)) {
      this.sounds.set(name, new Howl({ src: [src], preload: true }));
    }
    for (const [name, src] of Object.entries(voiceSources) as [VoiceId, string][]) {
      const voice = new Howl({ src: [src], preload: true, html5: true });
      voice.on("end", () => {
        if (this.activeVoice !== voice) return;
        const next = this.followVoice;
        this.followVoice = null;
        this.activeVoice = null;
        if (next) this.playVoice(next);
      });
      this.voices.set(name, voice);
    }
    this.ambience = new Howl({ src: [ambienceLoop()], loop: true, volume: this.levels.music, preload: true });
    Howler.volume(this.levels.muted ? 0 : this.levels.master);
  }
}

export const audioManager = new AudioManager();
