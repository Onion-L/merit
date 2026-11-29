// The top of the window: on the desktops a slim title row with the system's
// window controls and the name of what is shown; under it, everywhere, the
// strip of tabs (the library, and each resume that is open) with the actions
// the screen in front has. Both rows are one surface, so the window opens on
// what is in it rather than on a stack of bars.
import { TitleBar } from "nsh/base";
import { isAvailable } from "nsh/desktop";
import { Text, View } from "nsh";
import { tx } from "../i18n";
import { findResume, historyOf, redo, undo } from "../store/library";
import { activeResumeId, closeResume, goToLibrary, openResume, openTabs } from "../store/session";
import { Button, DocTab, DropdownMenu, IconButton } from "../ui";
import { requestExport, requestImport, requestTemplate, showSettings } from "./overlays";
import { newBlankResume } from "./actions";

/** Each row's height, in points: the system's own title bar, and the tabs'. The strip leaves room above and below its controls, which stand 28 points high. */
export const TITLE_ROW = 28;
export const TAB_ROW = 40;

/** The tab of the library, among the tabs of the resumes that are open. */
const LIBRARY = "library";

interface Tab {
  id: string;
  title: string;
  icon?: "layout-grid" | "file-text";
  closable?: boolean;
}

/** The way to start a resume: empty, from a template, or from a file. */
export function NewResumeMenu(props: { testID: string }) {
  return (
    <DropdownMenu
      testID={props.testID}
      label={tx("library.newResume")}
      icon="plus"
      iconOnly
      variant="ghost"
      items={[
        { id: "blank", label: tx("library.blankResume"), icon: "file-plus", shortcut: "mod+n" },
        { id: "template", label: tx("library.fromTemplate"), icon: "layout-template" },
        { id: "import", label: tx("library.importFile"), icon: "file-up", shortcut: "mod+i" },
      ]}
      onSelect={(id) => {
        if (id === "blank") newBlankResume();
        else if (id === "template") requestTemplate();
        else requestImport();
      }}
    />
  );
}

export function AppHeader() {
  const tabs = (): Tab[] => [
    { id: LIBRARY, title: tx("library.title"), icon: "layout-grid" },
    ...openTabs()
      .map((id) => ({ id, resume: findResume(id) }))
      .filter((entry) => entry.resume !== undefined)
      .map((entry) => ({ id: entry.id, title: entry.resume?.name ?? "", icon: "file-text" as const, closable: true })),
  ];
  const active = () => activeResumeId() ?? LIBRARY;
  const resume = () => findResume(activeResumeId() ?? "");
  const history = historyOf;

  return (
    <View class="flex-col bg-background" testID="app-header">
      {/* `TitleBar` keeps the window movable and its controls clear of this content */}
      <If when={isAvailable}>
        <TitleBar class="relative flex-row items-center" style={{ height: TITLE_ROW }} testID="app-title-bar">
          {/* centered in the window, however wide the controls leave the row */}
          <View class="pointer-events-none absolute inset-x-0 inset-y-0 flex-row items-center justify-center">
            <Text class="max-w-[46%] truncate text-[13px] font-medium text-foreground" testID="window-title">
              {resume()?.name ?? tx("app.name")}
            </Text>
          </View>
        </TitleBar>
      </If>

      <View class="flex-row items-center gap-2 border-b border-border px-3.5" style={{ height: TAB_ROW }} testID="app-tab-strip">
        {/* The tabs give up their width before they push the actions off the window; past that they are cut, as they were. The way to add one stays outside the cut, where its tip can show. */}
        <View class="min-w-0 shrink flex-row items-center gap-1" testID="doc-tabs">
          <View class="min-w-0 shrink flex-row items-center gap-1 overflow-hidden" testID="doc-tab-list">
            <Each of={tabs()} key={(tab) => tab.id}>
              {(tab) => (
                <DocTab
                  label={tab().title}
                  icon={tab().icon}
                  selected={active() === tab().id}
                  onPress={() => (tab().id === LIBRARY ? goToLibrary() : openResume(tab().id))}
                  onClose={tab().closable ? () => closeResume(tab().id) : undefined}
                  testID={`tab-${tab().id}`}
                />
              )}
            </Each>
          </View>
          <NewResumeMenu testID="new-tab" />
        </View>

        {/* the room between the tabs and the actions moves the window */}
        <View class="w-3 flex-1" desktop={{ windowDrag: true }} />

        <View class="flex-row items-center gap-2" testID="title-actions">
          <If when={resume() === undefined}>
            <Button variant="ghost" size="sm" icon="file-up" onPress={requestImport} testID="import">
              {tx("library.importFile")}
            </Button>
          </If>
          <If when={resume() !== undefined}>
            <View class="flex-row items-center gap-1">
              <IconButton
                icon="undo-2"
                box={28}
                iconSize={15}
                label={tx("common.undo")}
                disabled={!history().canUndo}
                onPress={() => undo(activeResumeId() ?? "")}
                tooltip={tx("common.undo")}
                shortcut="mod+z"
                testID="undo"
              />
              <IconButton
                icon="redo-2"
                box={28}
                iconSize={15}
                label={tx("common.redo")}
                disabled={!history().canRedo}
                onPress={() => redo(activeResumeId() ?? "")}
                tooltip={tx("common.redo")}
                shortcut="shift+mod+z"
                testID="redo"
              />
            </View>
          </If>
          <If when={resume() !== undefined}>
            <Button variant="primary" size="sm" icon="download" onPress={() => requestExport(activeResumeId() ?? "")} testID="export">
              {tx("export.title")}
            </Button>
          </If>
          <IconButton
            icon="settings-2"
            iconSize={15}
            box={28}
            label={tx("common.settings")}
            onPress={() => showSettings(true)}
            tooltip={tx("common.settings")}
            shortcut="mod+,"
            testID="settings"
          />
        </View>
      </View>
    </View>
  );
}
