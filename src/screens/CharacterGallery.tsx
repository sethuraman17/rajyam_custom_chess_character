import { useState } from "react";
import { GalleryDuel } from "@/components/GalleryDuel";
import { characterProfiles, type CharacterProfile } from "@/data/characterProfiles";
import { audioManager } from "@/game/audio/AudioManager";

export function CharacterGallery({ onBack }: { onBack: () => void }) {
  const [selectedId, setSelectedId] = useState<CharacterProfile["id"]>("pawn");

  return (
    <main className="page">
      <header className="page-head">
        <button className="btn btn-ghost" onClick={onBack}>Back</button>
        <div>
          <p className="eyebrow">The white court</p>
          <h1>Character gallery</h1>
        </div>
      </header>
      <div className="gallery-grid">
        {characterProfiles.map((profile) => (
          <article key={profile.id} className="gallery-card">
            <div className={`preview preview-${profile.id}`}>
              <img src={profile.image} alt={profile.role} />
            </div>
            <div>
              <p className="eyebrow">{profile.role}</p>
              <h2>{profile.title}</h2>
              <p>{profile.movement}</p>
              <blockquote>“{profile.sample}”</blockquote>
            </div>
          </article>
        ))}
      </div>

      <section className="voice-stage panel">
        <div>
          <p className="eyebrow">Voices</p>
          <h2>Strike or fall</h2>
          <p>Choose one character. The board shows that moment, then the two buttons play it.</p>
        </div>
        <div className="voice-roster">
          {characterProfiles.map((profile) => (
            <button
              key={profile.id}
              className={profile.id === selectedId ? "voice-pick is-on" : "voice-pick"}
              onClick={() => {
                setSelectedId(profile.id);
                audioManager.stopVoice();
              }}
            >
              <img src={profile.image} alt="" />
              <span>{profile.role}</span>
            </button>
          ))}
        </div>
        <GalleryDuel characterId={selectedId} />
      </section>
    </main>
  );
}
