// Renders a full-bleed 1024x1024 icon PNG from resume-logo.svg (stripping outer squircle padding,
// drop shadow, and border) and compiles .github/macos/AppIcon.icon into Assets.car via Xcode actool.
// Re-run with `bun .github/macos/render-icon.mjs` whenever resume-logo.svg changes.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DIR = dirname(fileURLToPath(import.meta.url));
const ICON_BUNDLE = join(DIR, "AppIcon.icon");
const ASSETS_DIR = join(ICON_BUNDLE, "Assets");
const SVG_PATH = join(DIR, "resume-logo.svg");
const SIZE = 1024;

mkdirSync(ASSETS_DIR, { recursive: true });

// Extract <defs> and the inner artwork inside <g clip-path="url(#clip)"> from resume-logo.svg,
// stripping the outer rounded clip, outer drop shadow, and outer hairline stroke.
const rawSvg = readFileSync(SVG_PATH, "utf8");
const defsMatch = rawSvg.match(/<defs>[\s\S]*?<\/defs>/);
const groupMatch = rawSvg.match(/<g clip-path="url\(#clip\)">([\s\S]*?)<\/g>(?=<rect x="74")/);
if (!defsMatch || !groupMatch) {
  throw new Error("Unexpected structure in resume-logo.svg");
}
const innerMarkup = groupMatch[1].replace(/<rect x="72" y="72" width="880" height="880" rx="218" fill="url\(#base\)"\/>/, "");
const scale = (1024 / 880).toFixed(10);

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; }
  html, body { width: ${SIZE}px; height: ${SIZE}px; overflow: hidden; background: #171d2b; }
</style>
</head>
<body>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
    ${defsMatch[0]}
    <g transform="scale(${scale}) translate(-72, -72)">
      <rect x="0" y="0" width="1024" height="1024" fill="url(#base)"/>
      ${innerMarkup}
    </g>
  </svg>
</body>
</html>`;

const profile = mkdtempSync(join(tmpdir(), "merit-icon-"));
const htmlPath = join(profile, "icon.html");
writeFileSync(htmlPath, html);

const chrome = spawn(CHROME, [
  "--headless=new",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
  `--window-size=${SIZE},${SIZE}`,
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
await send("Emulation.setDeviceMetricsOverride", { width: SIZE, height: SIZE, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `file://${htmlPath}` });
await sleep(250);
const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: SIZE, height: SIZE, scale: 1 } });
writeFileSync(join(ASSETS_DIR, "icon-full.png"), Buffer.from(shot.result.data, "base64"));

const iconJson = {
  fill: {
    solid: "extended-srgb:0.12549,0.15686,0.22745,1.00000",
  },
  groups: [
    {
      layers: [
        {
          "image-name": "icon-full.png",
          name: "icon",
          position: {
            scale: 1.0,
            "translation-in-points": [0, 0],
          },
        },
      ],
      shadow: {
        kind: "neutral",
        opacity: 0.0,
      },
      translucency: {
        enabled: false,
        value: 0.0,
      },
    },
  ],
  "supported-platforms": {
    squares: ["macOS"],
  },
};
writeFileSync(join(ICON_BUNDLE, "icon.json"), `${JSON.stringify(iconJson, null, 2)}\n`);

const compileOut = mkdtempSync(join(tmpdir(), "merit-actool-"));
try {
  execFileSync("xcrun", [
    "actool",
    ICON_BUNDLE,
    "--compile", compileOut,
    "--output-format", "human-readable-text",
    "--output-partial-info-plist", join(compileOut, "partial.plist"),
    "--app-icon", "AppIcon",
    "--include-all-app-icons",
    "--enable-on-demand-resources", "NO",
    "--target-device", "mac",
    "--minimum-deployment-target", "14.0",
    "--platform", "macosx",
  ], { stdio: "inherit" });
  const carBytes = readFileSync(join(compileOut, "Assets.car"));
  writeFileSync(join(DIR, "Assets.car"), carBytes);
  console.log("wrote", join(DIR, "Assets.car"));
} finally {
  rmSync(compileOut, { recursive: true, force: true });
}
process.exit(0);
