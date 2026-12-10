// What the window holds: the header, the screen in front (the library, or
// one of the resumes that are open), and what either asks for over it.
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

/** Saves before the window hides or the app quits; the Dock brings the same window back. */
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

/** Saves what was kept while auto-save was off, the moment it turns on. */
function saveOnAutoSave() {
  effect(() => {
    if (autoSaveChoice() && librarySaveState() === "dirty") void saveNow();
  });
}

/**
 * The keys of the whole app, on every screen and wherever the focus is:
 * starting a resume, bringing one in, and the settings. Each resume's own
 * keys (undo, save, export, the panels, the zoom) are bound by its editor.
 * New and settings come before what a focused view binds itself
 * (`overFocused`): a rich text field keeps every key with a modifier
 * otherwise. Bringing one in does not: in a rich text field ⌘I is
 * italic, as it is in every editor, and the key is the field's while the
 * field has the focus.
 */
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
