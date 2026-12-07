import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const sourceDir = path.join(root, "images");
const outDir = path.join(root, "public", "assets", "characters");

/** Original filenames discovered in images/. Do not rename or overwrite these masters. */
const characters = [
  { id: "king", file: "Regal Chess King on a Phone.png", role: "wK" },
  { id: "queen", file: "Regal Chess Queen Portrait.png", role: "wQ" },
  { id: "knight", file: "Ornate Golden Centaur Knight Chess Piece.png", role: "wN" },
  { id: "bishop", file: "Regal Sage Bishop Chess Portrait.png", role: "wB" },
  { id: "rook", file: "Lion-Rook Warrior Portrait.png", role: "wR" },
  { id: "pawn", file: "Sunglasses Fantasy Chess Pawn.png", role: "wP" },
];

fs.mkdirSync(outDir, { recursive: true });

async function contentBounds(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const alphaFloor = 12;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * channels + 3];
      if (alpha > alphaFloor) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = 8;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(width - 1, maxX + pad);
  const bottom = Math.min(height - 1, maxY + pad);
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

const manifest = [];

for (const character of characters) {
  const input = path.join(sourceDir, character.file);
  if (!fs.existsSync(input)) {
    throw new Error(`Missing original artwork: ${input}`);
  }
  const meta = await sharp(input).metadata();
  const bounds = await contentBounds(input);
  if (!bounds) throw new Error(`No visible pixels in ${character.file}`);
  const output = path.join(outDir, `${character.id}.webp`);
  await sharp(input)
    .extract(bounds)
    .resize({
      width: 1024,
      height: 1024,
      fit: "inside",
      withoutEnlargement: false,
    })
    .webp({ quality: 88, alphaQuality: 100, effort: 4 })
    .toFile(output);
  const outMeta = await sharp(output).metadata();
  const record = {
    id: character.id,
    role: character.role,
    original: `images/${character.file}`,
    runtime: `/assets/characters/${character.id}.webp`,
    sourceWidth: meta.width,
    sourceHeight: meta.height,
    hasAlpha: Boolean(meta.hasAlpha),
    channels: meta.channels,
    trimmed: bounds,
    runtimeWidth: outMeta.width,
    runtimeHeight: outMeta.height,
  };
  manifest.push(record);
  console.log(
    `${character.role} ${character.file}: ${meta.width}x${meta.height} alpha=${meta.hasAlpha} channels=${meta.channels} -> ${outMeta.width}x${outMeta.height}`,
  );
}

const manifestPath = path.join(root, "public", "assets", "manifest.json");
fs.writeFileSync(manifestPath, JSON.stringify({ generatedAt: new Date().toISOString(), characters: manifest }, null, 2));
console.log(`Wrote ${manifest.length} runtime textures.`);
