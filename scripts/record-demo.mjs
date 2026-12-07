import { chromium } from "@playwright/test";
import { mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";

const base = process.env.DEMO_URL ?? "http://127.0.0.1:4173";
const outDir = path.resolve("demo");
const raw = path.join(outDir, "raw.webm");
await mkdir(outDir, { recursive: true });
await rm(raw, { force: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: outDir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const started = Date.now();
const cues = {};
const mark = (name) => {
  cues[name] = Number(((Date.now() - started) / 1000).toFixed(3));
  console.log(`CUE ${name} ${cues[name]}`);
};

function squarePoint(box, file, rank) {
  const margin = Math.max(26, Math.min(box.width, box.height) * 0.065);
  const board = Math.min(box.width, box.height) - margin * 2;
  const square = board / 8;
  const originX = (box.width - board) / 2;
  const originY = (box.height - board) / 2;
  const col = file.charCodeAt(0) - 97;
  const row = 8 - rank;
  return {
    x: box.x + originX + (col + 0.5) * square,
    y: box.y + originY + (row + 0.5) * square,
  };
}

async function glide(pixels) {
  await page.mouse.move(640, 420);
  const steps = Math.max(6, Math.round(Math.abs(pixels) / 90));
  const step = pixels / steps;
  for (let index = 0; index < steps; index += 1) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(160);
  }
}

try {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "RAJYAM" }).waitFor();
  await page.waitForTimeout(3500);

  mark("gameStart");
  await page.getByRole("button", { name: "Play against the court" }).click();
  const canvas = page.locator("canvas");
  await canvas.waitFor();
  await page.getByText("Setting the court").waitFor({ state: "hidden", timeout: 20000 });
  await page.waitForTimeout(4800);

  const box = await canvas.boundingBox();
  if (!box) throw new Error("The board canvas has no size.");
  const from = squarePoint(box, "e", 2);
  const to = squarePoint(box, "e", 4);
  mark("move");
  await page.mouse.click(from.x, from.y);
  await page.waitForTimeout(500);
  await page.mouse.click(to.x, to.y);
  await page.waitForFunction(() => /\d+\.\s+\S+\s+\S+/.test(document.querySelector(".history")?.textContent ?? ""), null, {
    timeout: 30000,
  });
  mark("replied");
  await page.waitForTimeout(4000);

  await page.getByRole("button", { name: "RAJYAM" }).click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(1400);
  await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "RAJYAM" }).waitFor();
  await page.waitForTimeout(1800);

  await page.getByRole("button", { name: "Character gallery" }).click();
  await page.getByRole("heading", { name: "Character gallery" }).waitFor();
  await page.addStyleTag({
    content: ".gallery-board{width:min(100%,520px)}.voice-scene{grid-template-columns:minmax(300px,520px) 1fr;align-items:center}",
  });
  await page.waitForTimeout(1200);
  await glide(900);
  await page.waitForTimeout(500);
  await page.locator(".voice-stage").scrollIntoViewIfNeeded();
  await glide(220);

  await page.getByRole("button", { name: "Rook", exact: true }).click();
  const attack = page.getByRole("button", { name: "Attacking" });
  await attack.waitFor();
  await page.locator(".gallery-board").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  mark("attack");
  await attack.click();
  await page.waitForTimeout(3600);

  await page.getByRole("button", { name: "Bishop", exact: true }).click();
  await page.waitForTimeout(900);
  mark("fall");
  await page.getByRole("button", { name: "Getting attacked" }).click();
  await page.waitForTimeout(5000);
  mark("end");
} finally {
  const video = page.video();
  await context.close();
  await browser.close();
  const recorded = video ? await video.path() : "";
  if (recorded && path.resolve(recorded) !== raw) await rename(recorded, raw);
  console.log(`RAW ${raw}`);
  console.log(`CUES ${JSON.stringify(cues)}`);
}
