import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const url = process.argv[2];
if (!url) {
  console.error("usage: bun scripts/og.mjs <url of the running site>");
  process.exit(2);
}
const OUT = new URL("../public/og.jpg", import.meta.url);

const profile = mkdtempSync(join(tmpdir(), "merit-og-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1200,630", "--force-color-profile=srgb", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--mute-audio", "about:blank"], { stdio: "ignore" });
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
await send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
await send("Page.navigate", { url });
for (let i = 0; i < 60; i++) {
  const asked = await send("Runtime.evaluate", { expression: "Boolean(window.__merit)", returnByValue: true });
  if (asked.result?.result?.value) break;
  await sleep(500);
}
await send("Runtime.evaluate", { expression: "window.__merit.seek(window.__merit.duration)", returnByValue: true });
await sleep(900);
const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 88, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 0.5 } });
writeFileSync(OUT, Buffer.from(shot.result.data, "base64"));
console.log("wrote", OUT.pathname);
process.exit(0);
