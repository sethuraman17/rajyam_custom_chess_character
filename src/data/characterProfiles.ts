export interface CharacterProfile {
  id: "king" | "queen" | "knight" | "bishop" | "rook" | "pawn";
  role: string;
  title: string;
  image: string;
  movement: string;
  sample: string;
}

export const characterProfiles: CharacterProfile[] = [
  {
    id: "king",
    role: "King",
    title: "The Royal Hotline",
    image: "/assets/characters/king.webp",
    movement: "Slow, confident steps. The crown does not rush, the phone might.",
    sample: "Hello, konjam urgent ah help venum!",
  },
  {
    id: "queen",
    role: "Queen",
    title: "The Velvet Sovereign",
    image: "/assets/characters/queen.webp",
    movement: "Elegant, fast and powerful. She crosses the kingdom in one glide.",
    sample: "I run this kingdom!",
  },
  {
    id: "knight",
    role: "Knight",
    title: "The Centaur of the Files",
    image: "/assets/characters/knight.webp",
    movement: "A jumping arc, a spear held high, and a hoof-like landing.",
    sample: "Kuthirai varudhu, vazhiya vidu!",
  },
  {
    id: "bishop",
    role: "Bishop",
    title: "The Diagonal Sage",
    image: "/assets/characters/bishop.webp",
    movement: "Mystical diagonals with a trail of gold.",
    sample: "Diagonal la varen, paathuko!",
  },
  {
    id: "rook",
    role: "Rook",
    title: "The Fortress Prince",
    image: "/assets/characters/rook.webp",
    movement: "Heavy, grounded sliding. The rank clears when he arrives.",
    sample: "Straight ah varen da!",
  },
  {
    id: "pawn",
    role: "Pawn",
    title: "The Sunglass Vanguard",
    image: "/assets/characters/pawn.webp",
    movement: "Quick, confident, with a little bounce in the step.",
    sample: "Small piece, big damage!",
  },
];
