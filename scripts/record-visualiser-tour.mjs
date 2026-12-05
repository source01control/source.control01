/**
 * Records a short desktop tour of /visualiser for the mobile hybrid page.
 * Usage: node scripts/record-visualiser-tour.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "public", "videos");
const tmpDir = path.join(root, ".tour-tmp");
const imagePath = path.join(root, "public", "images", "releases", "SCTRL005-tour.jpg");
const baseUrl = process.env.VISUALISER_URL || "http://localhost:3000/visualiser";

async function clickByText(page, text) {
  await page.evaluate((label) => {
    const btn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent.trim() === label);
    if (!btn) throw new Error(`Button not found: ${label}`);
    btn.click();
  }, text);
}

async function clickByTitle(page, title) {
  await page.locator(`button[title="${title}"]`).first().click();
}

/** Click a preset card by its visible name. */
async function clickPreset(page, name) {
  await page.evaluate((label) => {
    const btn = Array.from(document.querySelectorAll("button")).find((b) => {
      const nameEl = b.querySelector("[class*='presetName']");
      return nameEl && nameEl.textContent.trim() === label;
    });
    if (!btn) throw new Error(`Preset not found: ${label}`);
    if (btn.disabled) throw new Error(`Preset disabled: ${label}`);
    btn.scrollIntoView({ block: "nearest", inline: "nearest" });
    btn.click();
  }, name);
}

await fs.mkdir(outDir, { recursive: true });
await fs.rm(tmpDir, { recursive: true, force: true });
await fs.mkdir(tmpDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  recordVideo: {
    dir: tmpDir,
    size: { width: 1440, height: 900 },
  },
});
const page = await context.newPage();

console.log("Opening", baseUrl);
await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);

// Upload Tech Two artwork
const fileInput = page.locator('input[type="file"]').first();
await fileInput.setInputFiles(imagePath);
await page.waitForTimeout(1400);

// Square art — switch to 1:1 so it fills the preview frame
await clickByText(page, "1:1");
await page.waitForTimeout(500);

// Play so effects read while we tour presets
await clickByTitle(page, "Play / pause (Space)");
await page.waitForTimeout(900);

// Open Presets and scroll through looks
await clickByText(page, "presets");
await page.waitForTimeout(700);

const presetTour = [
  "Pulse",
  "Glitch Drop",
  "Underground",
  "Lo-fi VHS",
  "Vinyl Spin",
  "Acid Duotone",
  "Kaleido Dream",
  "Clean",
];
for (const name of presetTour) {
  try {
    await clickPreset(page, name);
  } catch (err) {
    console.warn(String(err));
  }
  await page.waitForTimeout(1600);
}

await page.waitForTimeout(1200);

// Peek transport / layers briefly
await clickByText(page, "layers");
await page.waitForTimeout(1000);

const videoPath = await page.video().path();
await context.close();
await browser.close();

const destWebm = path.join(outDir, "visualiser-tour.webm");
await fs.copyFile(videoPath, destWebm);
await fs.rm(tmpDir, { recursive: true, force: true });

console.log("Wrote", destWebm);
const stat = await fs.stat(destWebm);
console.log("Size", Math.round(stat.size / 1024), "KB");
