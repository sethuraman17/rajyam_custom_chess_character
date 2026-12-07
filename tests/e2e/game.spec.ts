import { expect, test } from "@playwright/test";

test("menu, board and settings render", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "RAJYAM" })).toBeVisible();
  await page.getByRole("button", { name: "Character gallery" }).click();
  await expect(page.getByRole("heading", { name: "The Royal Hotline" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Play against the court" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("status")).toContainText(/move|Preparing|thinking/i);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: testInfo.outputPath("board.png"), fullPage: true });
  expect(errors, errors.join("\n")).toEqual([]);
});
