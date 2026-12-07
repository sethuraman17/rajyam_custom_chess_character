import type { DialogueEvent, PieceSymbol } from "@/types/game";

export const dialogues: Record<PieceSymbol, Partial<Record<DialogueEvent, string[]>>> = {
  k: {
    move: ["Hello, konjam urgent ah help venum!", "King walking. Hold my calls."],
    capture: ["Call cut. Piece cut.", "One missed call, one missing piece."],
    check: ["Enna da, king ah check panreenga?", "This is a royal emergency."],
    castle: ["Shifting the palace. Don't drop the signal.", "Queenside or kingside, the crown stays online."],
    victory: ["Call ended. We won.", "Tell the court I said checkmate."],
    defeat: ["Hello, konjam urgent ah help venum!", "Network full. Kingdom also full."],
  },
  q: {
    move: ["I run this kingdom!", "Make way. Velvet has right of way."],
    capture: ["Game over, darling!", "That square was already mine."],
    check: ["Check. Try looking dignified.", "I can see the whole board, dear."],
    victory: ["Game over, darling!", "The kingdom stays with me."],
    defeat: ["Even queens rest. Briefly.", "Note this loss. I will not."],
  },
  n: {
    move: ["Kuthirai varudhu, vazhiya vidu!", "Jump pannitten, catch me if you can!"],
    knight: ["Kuthirai varudhu, vazhiya vidu!", "Jump pannitten, catch me if you can!"],
    capture: ["Hoof first, questions later.", "Spear delivered. You're welcome."],
    check: ["Check from a square you forgot.", "Horses don't do traffic rules."],
    victory: ["The stable throws a party.", "Caught you. Neigh-ver saw it coming."],
  },
  b: {
    move: ["Ellam namma plan padi nadakkudhu.", "Diagonal la varen, paathuko!"],
    capture: ["The rite is complete.", "Blessings, and also removal."],
    check: ["Diagonal la varen, paathuko!", "The staff has reached the king."],
    victory: ["Ellam namma plan padi nadakkudhu.", "The ceremony ends in checkmate."],
  },
  r: {
    move: ["Straight ah varen da!", "En route la yaarum nikka koodadhu!"],
    capture: ["Wall meets visitor. Wall wins.", "Clear the file. I brought the fort."],
    check: ["Straight line. No excuses.", "En route la yaarum nikka koodadhu!"],
    castle: ["The gate moves with the crown.", "Fortress, relocated."],
    victory: ["The walls held.", "Straight ah jeichutom."],
  },
  p: {
    move: ["Pawn nu nenachiya?", "Small piece, big attitude."],
    capture: ["Small piece, big damage!", "Sunglasses stay on for this."],
    promotion: ["Promotion accepted. Obviously.", "From pawn to problem."],
    check: ["Pawn nu nenachiya?", "Didn't see the little one, did you?"],
    victory: ["Small piece, big damage!", "The vanguard finished it."],
  },
};
