// What the window holds: the header, the screen in front (the library, or
// one of the resumes that are open), and what either asks for over it.
import { Application, currentWindow, isAvailable } from "nsh/desktop";
import { View, effect } from "nsh";
import { librarySaveState, saveNow } from "../store/library";
import { findResume } from "../store/library";
import { autoSaveChoice } from "../store/settings";
import { activeResumeId, openTabs } from "../store/session";
import { ConfirmHost, ToastHost } from "../ui";
import { Library } from "../library/Library";
import { TemplateChooser } from "../library/TemplateChooser";
import { Editor } from "../editor/Editor";
import { ExportDialog } from "../platform/exporter";
import { ImportDialog } from "../platform/importer";
import { AppHeader } from "./AppHeader";
import { SettingsDialog } from "./SettingsDialog";

/** The library, and each resume that is open: the one in front shows; the others keep their place. */
function Screens() {
  return (
    <View class="relative min-h-0 flex-1 flex-col" testID="screens">
      <View class="min-h-0 flex-1 flex-col" classList={{ hidden: activeResumeId() !== null }} testID="screen-library">
        <Library />
      </View>
      <Each of={openTabs()} key={(id) => id}>
        {(id) => (
          <If when={findResume(id()) !== undefined}>
            {/* While another screen is in front it stays: where the pages were scrolled to, the zoom, what is folded. */}
            <View class="min-h-0 flex-1 flex-col" classList={{ hidden: activeResumeId() !== id() }} testID={`screen-${id()}`}>
              <Editor resumeId={id()} />
            </View>
          </If>
        )}
      </Each>
    </View>
  );
}

/** Saves before the app leaves, however it leaves: a quit, or the window's close. */
function saveBeforeLeaving() {
  effect(() => {
    if (!isAvailable) return;
    const stops = [
      Application.on("quitRequest", async () => {
        await saveNow();
        Application.quit();
      }),
    ];
    const window = currentWindow();
    window.set({ closeOnPress: false });
    stops.push(
      window.on("closePress", async () => {
        await saveNow();
        window.set({ closeOnPress: true });
        window.close();
      }),
    );
    return () => stops.forEach((stop) => stop());
  });
}

/** Saves what was kept while auto-save was off, the moment it turns on. */
function saveOnAutoSave() {
  effect(() => {
    if (autoSaveChoice() && librarySaveState() === "dirty") void saveNow();
  });
}

export function Shell() {
  saveBeforeLeaving();
  saveOnAutoSave();
  return (
    <View class="min-h-0 flex-1 flex-col" testID="shell">
      <AppHeader />
      <Screens />
      <ExportDialog />
      <ImportDialog />
      <TemplateChooser />
      <SettingsDialog />
      <ConfirmHost />
      <ToastHost />
    </View>
  );
}
