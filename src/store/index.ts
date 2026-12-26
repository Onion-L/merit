import { signal } from "nsh";
import { installTranslations } from "../i18n";
import { settleFonts } from "../layout/measure";
import { loadLibrary, findResume } from "./library";
import { loadSession, restoreSession } from "./session";
import { loadSettings } from "./settings";

const ready = signal(false);

export const appReady = () => ready();

export async function startApp(): Promise<void> {
  installTranslations();
  await loadSettings();
  const [, session] = await Promise.all([loadLibrary(), loadSession()]);
  restoreSession(session, (id) => findResume(id) !== undefined);
  ready.set(true);
  void settleFonts();
}
