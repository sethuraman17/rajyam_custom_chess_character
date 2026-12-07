import { useEffect, useRef, useState } from "react";
import { BoardStage } from "@/game/rendering/BoardStage";
import { gameActions, session } from "@/stores/gameStore";
import { useSettings } from "@/stores/settingsStore";

export function ChessBoard() {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<BoardStage | null>(null);
  const quality = useSettings((state) => state.graphics);
  const cinematic = useSettings((state) => state.cinematic);
  const reduced = useSettings((state) => state.reducedMotion);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const stage = new BoardStage();
    stageRef.current = stage;
    stage.onSquare = (square) => gameActions.pointerSquare(square);
    stage.onDrop = (from, to) => gameActions.attempt(from, to);
    stage.onReady = () => setBooting(false);
    stage.onError = (message) => setError(message);
    stage.setPresentation({ cinematic, reduced, quality });
    let cancel = false;
    void stage.mount(host, quality).then(() => {
      if (cancel) return;
      session.bindBoard({
        animate: (move) => stage.animate(move),
        interrupt: () => stage.interrupt(),
      });
      stage.apply(session.getState());
    });
    const unsubscribe = session.subscribe((state) => stage.apply(state));
    return () => {
      cancel = true;
      unsubscribe();
      session.bindBoard(null);
      stage.destroy();
      stageRef.current = null;
    };
    // Presentation updates are applied by the effect below. Remount only when resolution changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  useEffect(() => {
    stageRef.current?.setPresentation({ cinematic, reduced, quality });
  }, [cinematic, reduced, quality]);

  return (
    <div className="board-host" ref={hostRef} data-quality={quality}>
      {booting && <div className="board-boot">Setting the court…</div>}
      {error && <p className="board-note">{error}</p>}
    </div>
  );
}
