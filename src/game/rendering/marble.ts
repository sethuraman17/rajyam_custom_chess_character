import { Texture } from "pixi.js";

function canvasTexture(canvas: HTMLCanvasElement): Texture {
  const texture = Texture.from(canvas);
  texture.source.style.scaleMode = "linear";
  return texture;
}

export function createMarbleTexture(kind: "light" | "dark"): Texture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Texture.WHITE;
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  if (kind === "light") {
    gradient.addColorStop(0, "#f8f1e4");
    gradient.addColorStop(0.48, "#e6d2b2");
    gradient.addColorStop(1, "#f3e6cf");
  } else {
    gradient.addColorStop(0, "#34363e");
    gradient.addColorStop(0.5, "#17181d");
    gradient.addColorStop(1, "#262830");
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const image = ctx.getImageData(0, 0, size, size);
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = (Math.random() - 0.5) * (kind === "light" ? 16 : 20);
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + grain));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + grain));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + grain));
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalAlpha = kind === "light" ? 0.09 : 0.16;
  ctx.strokeStyle = kind === "light" ? "#ffffff" : "#d4af37";
  ctx.lineWidth = 1.2;
  for (let vein = 0; vein < 6; vein += 1) {
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let step = 0; step < 7; step += 1) {
      x += (Math.random() - 0.45) * 70;
      y += (Math.random() - 0.45) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvasTexture(canvas);
}

export function createShadowTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Texture.WHITE;
  const gradient = ctx.createRadialGradient(64, 24, 6, 64, 24, 62);
  gradient.addColorStop(0, "rgba(0,0,0,0.5)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 48);
  return canvasTexture(canvas);
}

export function createLetterTexture(letter: string): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Texture.WHITE;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#8b6425";
  ctx.beginPath();
  ctx.arc(128, 128, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f8eedc";
  ctx.font = "700 96px Cinzel, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, 128, 136);
  return canvasTexture(canvas);
}
