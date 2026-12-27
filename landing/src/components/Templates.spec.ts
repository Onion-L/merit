import tailwindcss from "@tailwindcss/vite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import type { ViteDevServer } from "vite";

const chrome = Bun.which("google-chrome") ?? Bun.which("chromium") ?? Bun.which("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");

describe.skipIf(!chrome)("the template gallery", () => {
  let server: ViteDevServer;
  let profile: string;
  beforeAll(async () => {
    profile = mkdtempSync(join(tmpdir(), "merit-templates-"));
    server = await createServer({
      configFile: false,
      appType: "custom",
      cacheDir: join(profile, "vite"),
      plugins: [tailwindcss()],
      server: { host: "127.0.0.1", port: 0, hmr: false },
    });
    server.middlewares.use(async (req, res) => {
      res.setHeader("Content-Type", "text/html");
      const size = req.url?.match(/^\/(\d+)x(\d+)$/);
      if (size) {
        res.end(`<!doctype html><iframe width="${size[1]}" height="${size[2]}" src="/gallery"></iframe>`);
        return;
      }
      res.end(await server.transformIndexHtml("/index.html", `<!doctype html><div id="root"></div>
        <script type="module">
          import { createElement as h } from "react";
          import { flushSync } from "react-dom";
          import { createRoot } from "react-dom/client";
          import { LocaleProvider } from "/src/i18n";
          import { Templates } from "/src/components/Templates";
          import "/src/styles.css";
          const root = createRoot(document.getElementById("root"));
          flushSync(() => root.render(h(LocaleProvider, { value: { locale: "en" } }, h(Templates))));
          const stage = document.querySelector(".template-scroll-stage");
          const panel = stage.querySelector(".template-preview").lastElementChild;
          flushSync(() => panel.querySelector('[aria-label="Compact Career"]').click());
          const chosen = panel.querySelector('[aria-label="Compact Career"]');
          chosen.focus();
          flushSync(() => chosen.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
          const focused = document.activeElement.getAttribute("aria-label");
          const selected = panel.querySelector('[aria-pressed="true"]').getAttribute("aria-label");
          flushSync(() => chosen.click());
          const bounds = panel.getBoundingClientRect();
          const buttons = [...panel.querySelectorAll("button")];
          const inside = buttons.every(button => {
            const rect = button.getBoundingClientRect();
            return rect.left >= bounds.left && rect.right <= bounds.right;
          });
          const clear = stage.querySelector(".template-language").getBoundingClientRect().bottom <= stage.querySelector(".mp").getBoundingClientRect().top;
          parent.document.body.textContent = JSON.stringify({
            inside, clear, focused, selected, count: buttons.length, pinned: getComputedStyle(stage).position === "sticky", name: panel.querySelector("p span").textContent
          });
        </script>`));
    });
    await server.listen();
  });
  afterAll(async () => {
    await server.close();
    rmSync(profile, { recursive: true, force: true });
  });

  async function gallery(size: string) {
    const browser = Bun.spawn([
      chrome!, "--headless", "--no-first-run", `--user-data-dir=${profile}`, "--hide-scrollbars",
      "--dump-dom", new URL(size, server.resolvedUrls!.local[0]).href,
    ], { stdout: "pipe", stderr: "ignore" });
    const html = await new Response(browser.stdout).text();
    expect(await browser.exited).toBe(0);
    const result = html.match(/<body>(\{.*\})<\/body>/);
    if (!result) throw new Error(`No gallery measurements at ${size}: ${html.slice(-300)}`);
    return JSON.parse(result[1]!);
  }

  test("all swatches and navigation buttons fit with a long English name", async () => {
    const desktop = await gallery("1280x720");
    expect(desktop.name).toBe("Compact Career");
    expect(desktop.count).toBe(23);
    expect(desktop.inside).toBe(true);
    expect(desktop.pinned).toBe(true);
  }, 15000);

  test("a tall phone can scroll past the sample and use the arrow keys to compare templates", async () => {
    const phone = await gallery("390x844");
    expect(phone.pinned).toBe(false);
    expect(phone.focused).toBe("Modern Header");
    expect(phone.selected).toBe("Modern Header");
    expect(phone.inside).toBe(true);
  }, 15000);

  test("a short phone leaves the contact line clear and the controls reachable by scrolling", async () => {
    const phone = await gallery("320x568");
    expect(phone.clear).toBe(true);
    expect(phone.pinned).toBe(false);
  }, 15000);
});
