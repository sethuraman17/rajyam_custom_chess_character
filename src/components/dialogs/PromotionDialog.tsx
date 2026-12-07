import { textureForPromotion } from "@/config/assets";
import { gameActions } from "@/stores/gameStore";
import type { Color } from "chess.js";
import type { PromotionPiece } from "@/types/game";

const options: { id: PromotionPiece; label: string }[] = [
  { id: "q", label: "Queen" },
  { id: "r", label: "Rook" },
  { id: "b", label: "Bishop" },
  { id: "n", label: "Knight" },
];

export function PromotionDialog({ color }: { color: Color }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="promote-title">
      <div className="modal promote-modal">
        <p className="eyebrow">Promotion</p>
        <h2 id="promote-title">Choose the new rank</h2>
        <div className="promote-grid">
          {options.map((option) => (
            <button key={option.id} className="promote-card" onClick={() => gameActions.choosePromotion(option.id)}>
              <img src={textureForPromotion(color, option.id)} alt="" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-ghost" onClick={() => gameActions.cancelPromotion()}>
          Keep the pawn
        </button>
      </div>
    </div>
  );
}
