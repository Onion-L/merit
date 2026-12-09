// Renders the Retina DMG installer background (@1x 660x400 and @2x 1320x800) with headless Chrome.
// Re-run with `bun .github/dmg/render-background.mjs` whenever the installer window artwork changes.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DIR = dirname(fileURLToPath(import.meta.url));
const WIDTH = 660;
const HEIGHT = 400;

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    position: relative;
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    background:
      radial-gradient(62% 78% at 50% 42%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.14) 58%, transparent 100%),
      radial-gradient(78% 74% at 12% 10%, rgba(199, 217, 240, 0.85) 0%, transparent 62%),
      radial-gradient(74% 72% at 90% 90%, rgba(190, 210, 236, 0.8) 0%, transparent 62%),
      linear-gradient(155deg, #e2ebf6 0%, #f1f5fb 48%, #dce7f4 100%);
  }
  .stage {
    position: absolute;
    left: 62px;
    top: 64px;
    width: 536px;
    height: 244px;
    border-radius: 22px;
    background: linear-gradient(160deg, rgba(255, 255, 255, 0.84) 0%, rgba(246, 249, 254, 0.58) 100%);
    border: 1px solid rgba(19, 34, 59, 0.065);
    box-shadow:
      inset 0 1.5px 0 rgba(255, 255, 255, 0.96),
      0 0 0 1px rgba(255, 255, 255, 0.72),
      0 22px 48px -14px rgba(18, 36, 66, 0.13),
      0 6px 16px -4px rgba(18, 36, 66, 0.06);
  }
  .app-halo {
    position: absolute;
    left: 62px;
    top: 40px;
    width: 140px;
    height: 140px;
    border-radius: 999px;
    background: radial-gradient(circle, rgba(205, 221, 243, 0.42) 0%, rgba(220, 232, 248, 0.14) 48%, transparent 72%);
  }
  .drop-well {
    position: absolute;
    left: 326px;
    top: 32px;
    width: 156px;
    height: 178px;
    border-radius: 18px;
    border: 1.5px dashed rgba(23, 43, 77, 0.17);
    background: rgba(220, 230, 242, 0.24);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
  }
  .arrow {
    position: absolute;
    left: 268px;
    top: 110px;
    transform: translate(-50%, -50%);
    width: 72px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .caption {
    position: absolute;
    left: 0;
    right: 0;
    top: 336px;
    text-align: center;
    font-size: 12.5px;
    line-height: 18px;
    font-weight: 500;
    letter-spacing: -0.005em;
    color: rgba(45, 62, 90, 0.82);
  }
  .caption .dot {
    margin: 0 7px;
    opacity: 0.45;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="stage">
      <div class="app-halo"></div>
      <div class="drop-well"></div>
      <div class="arrow">
        <svg width="72" height="24" viewBox="0 0 72 24" fill="none">
          <defs>
            <linearGradient id="arrowLine" x1="6" y1="12" x2="62" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#465874" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#172B4D" stop-opacity="0.62"/>
            </linearGradient>
          </defs>
          <path d="M6 12H62" stroke="url(#arrowLine)" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3.5 4"/>
          <path d="M55.5 6L62.5 12L55.5 18" stroke="#172B4D" stroke-opacity="0.68" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
    </div>
    <div class="caption">Drag Merit to Applications<span class="dot">·</span>拖入 Applications 即可安装</div>
  </div>
</body>
</html>`;

const profile = mkdtempSync(join(tmpdir(), "merit-dmg-bg-"));
const htmlPath = join(profile, "bg.html");
writeFileSync(htmlPath, html);

const chrome = spawn(CHROME, [
  "--headless=new",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
  `--window-size=${WIDTH},${HEIGHT}`,
  "--force-color-profile=srgb",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  "--mute-audio",
  "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanup = () => {
  chrome.kill();
  rmSync(profile, { recursive: true, force: true });
};
process.on("exit", cleanup);

const portFile = join(profile, "DevToolsActivePort");
let port = 0;
for (let i = 0; i < 100 && !port; i++) {
  await sleep(100);
  try {
    port = Number(readFileSync(portFile, "utf8").split("\n")[0]);
  } catch {}
}
if (!port) {
  console.error("Chrome did not start");
  process.exit(1);
}

const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((target) => target.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve) => (ws.onopen = resolve));

let id = 0;
const waiting = new Map();
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  waiting.get(message.id)?.(message);
  waiting.delete(message.id);
};
const send = (method, params = {}) => new Promise((resolve) => {
  const next = ++id;
  waiting.set(next, resolve);
  ws.send(JSON.stringify({ id: next, method, params }));
});

await send("Page.enable");
for (const [scale, name] of [
  [1, "background.png"],
  [2, "background@2x.png"],
]) {
  await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: scale, mobile: false });
  await send("Page.navigate", { url: `file://${htmlPath}` });
  await sleep(300);
  const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
  const target = join(DIR, name);
  writeFileSync(target, Buffer.from(shot.result.data, "base64"));
  console.log("wrote", target);
}
process.exit(0);
