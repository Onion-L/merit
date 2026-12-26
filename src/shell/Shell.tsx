import { Application, currentWindow, isAvailable } from "nsh/desktop";
import { View, effect, keymap } from "nsh";
import { findResume, librarySaveState, saveNow } from "../store/library";
import { autoSaveChoice } from "../store/settings";
import { activeResumeId, openTabs } from "../store/session";
import { ConfirmHost, ToastHost } from "../ui";
import { LinkHost } from "../editor/RichTextField";
import { Library } from "../library/Library";
import { TemplateChooser } from "../library/TemplateChooser";
import { Editor } from "../editor/Editor";
import { ExportDialog } from "../platform/exporter";
import { ImportDialog } from "../platform/importer";
import { AppHeader } from "./AppHeader";
import { SettingsDialog } from "./SettingsDialog";
import { newBlankResume } from "./actions";
import { requestImport, showSettings } from "./overlays";

function Screens() {
  return (
    <View class="relative min-h-0 flex-1 flex-col" testID="screens">
      <View class="min-h-0 flex-1 flex-col" classList={{ hidden: activeResumeId() !== null }} testID="screen-library">
        <Library />
      </View>
      <Each of={openTabs()} key={(id) => id}>
        {(id) => (
          <If when={findResume(id()) !== undefined}>
            <View class="min-h-0 flex-1 flex-col" classList={{ hidden: activeResumeId() !== id() }} testID={`screen-${id()}`}>
              <Editor resumeId={id()} />
            </View>
          </If>
        )}
      </Each>
    </View>
  );
}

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
    stops.push(Application.on("reopen", () => window.focus()));
    window.set({ closeOnPress: false });
    stops.push(
      window.on("closePress", async () => {
        await saveNow();
        window.hide();
      }),
    );
    return () => stops.forEach((stop) => stop());
  });
}

function saveOnAutoSave() {
  effect(() => {
    if (autoSaveChoice() && librarySaveState() === "dirty") void saveNow();
  });
}

function appKeys() {
  effect(() => keymap.bind({ "mod+n": newBlankResume, "mod+,": () => showSettings(true) }, { when: "always", overFocused: true }));
  effect(() => keymap.bind({ "mod+i": requestImport }, { when: "always" }));
}

export function Shell() {
  saveBeforeLeaving();
  saveOnAutoSave();
  appKeys();
  return (
    <View class="min-h-0 flex-1 flex-col" testID="shell">
      <AppHeader />
      <Screens />
      <ExportDialog />
      <ImportDialog />
      <TemplateChooser />
      <SettingsDialog />
      <ConfirmHost />
      <LinkHost />
      <ToastHost />
    </View>
  );
}
