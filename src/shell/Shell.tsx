import { Application, currentWindow, isAvailable } from "nsh/desktop";
import { View, effect, keymap, platform } from "nsh";
import { findResume, librarySaveState, saveNow } from "../store/library";
import { autoSaveChoice } from "../store/settings";
import { activeResumeId, openTabs } from "../store/session";
import { ConfirmHost, ToastHost } from "../ui";
import { LinkHost } from "../editor/RichTextField";
import { Library } from "../library/Library";
import { TemplateChooser } from "../library/TemplateChooser";
import { Editor } from "../editor/Editor";
import { ExportDialog } from "../platform/exporter";
import type { Destination } from "../platform/files";
import { ImportDialog } from "../platform/importer";
import { AppHeader } from "./AppHeader";
import { SettingsDialog } from "./SettingsDialog";
import { newBlankResume } from "./actions";
import { desktopEvents, quitFromWeb } from "./exit";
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
    if (platform.os === "web") return Application.on("quitRequest", () => quitFromWeb(Application));
    if (!isAvailable) return;
    const window = currentWindow();
    const events = desktopEvents(Application, window);
    window.set({ closeOnPress: false });
    const stops = [
      Application.on("quitRequest", events.quitRequest),
      Application.on("reopen", events.reopen),
      window.on("closePress", events.closePress),
    ];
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

export function Shell(props: { exportDestination?: Destination }) {
  saveBeforeLeaving();
  saveOnAutoSave();
  appKeys();
  return (
    <View class="min-h-0 flex-1 flex-col" testID="shell">
      <AppHeader />
      <Screens />
      <ExportDialog destination={props.exportDestination} />
      <ImportDialog />
      <TemplateChooser />
      <SettingsDialog />
      <ConfirmHost />
      <LinkHost />
      <ToastHost />
    </View>
  );
}
