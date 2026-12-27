import type { ApplicationModule, WindowRef } from "nsh/desktop";
import { librarySaveState, saveNow } from "../store/library";

export function quitFromWeb(app: Pick<ApplicationModule, "quit">) {
  if (librarySaveState() === "saved") app.quit();
}

export function desktopEvents(app: Pick<ApplicationModule, "quit" | "cancelQuitRequest">, window: Pick<WindowRef, "hide" | "focus">) {
  const saved = async () => await saveNow() && librarySaveState() === "saved";
  return {
    async quitRequest() {
      if (await saved()) app.quit();
      else app.cancelQuitRequest();
    },
    async closePress() {
      if (await saved()) window.hide();
    },
    reopen: () => window.focus(),
  };
}
