import type { PieceKey, PieceSymbol, PromotionPiece } from "@/types/game";

export interface CharacterAsset {
  key: PieceKey;
  id: string;
  role: string;
  src: string;
  original: string;
}

/**
 * Runtime textures prepared from the original files in images/.
 * Masters are never overwritten. Repeated white pieces share one texture.
 */
export const characterAssets = {
  wK: {
    key: "wK",
    id: "king",
    role: "King",
    src: "/assets/characters/king.webp",
    original: "images/Regal Chess King on a Phone.png",
  },
  wQ: {
    key: "wQ",
    id: "queen",
    role: "Queen",
    src: "/assets/characters/queen.webp",
    original: "images/Regal Chess Queen Portrait.png",
  },
  wN: {
    key: "wN",
    id: "knight",
    role: "Knight",
    src: "/assets/characters/knight.webp",
    original: "images/Ornate Golden Centaur Knight Chess Piece.png",
  },
  wB: {
    key: "wB",
    id: "bishop",
    role: "Bishop",
    src: "/assets/characters/bishop.webp",
    original: "images/Regal Sage Bishop Chess Portrait.png",
  },
  wR: {
    key: "wR",
    id: "rook",
    role: "Rook",
    src: "/assets/characters/rook.webp",
    original: "images/Lion-Rook Warrior Portrait.png",
  },
  wP: {
    key: "wP",
    id: "pawn",
    role: "Pawn",
    src: "/assets/characters/pawn.webp",
    original: "images/Sunglasses Fantasy Chess Pawn.png",
  },
} as const satisfies Record<"wK" | "wQ" | "wN" | "wB" | "wR" | "wP", CharacterAsset>;

export const opponentAssets: Record<"bK" | "bQ" | "bR" | "bB" | "bN" | "bP", string> = {
  bK: "/assets/opponent/king.svg",
  bQ: "/assets/opponent/queen.svg",
  bR: "/assets/opponent/rook.svg",
  bB: "/assets/opponent/bishop.svg",
  bN: "/assets/opponent/knight.svg",
  bP: "/assets/opponent/pawn.svg",
};

export const pieceTextures: Record<PieceKey, string> = {
  ...Object.fromEntries(Object.values(characterAssets).map((asset) => [asset.key, asset.src])),
  ...opponentAssets,
} as Record<PieceKey, string>;

export function pieceKey(color: "w" | "b", type: PieceSymbol): PieceKey {
  return `${color}${type.toUpperCase()}` as PieceKey;
}

export function textureForPromotion(color: "w" | "b", type: PromotionPiece): string {
  return pieceTextures[pieceKey(color, type)];
}
