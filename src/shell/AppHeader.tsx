// The top of the window: one row. On the desktops the system's window
// controls sit at its left, over a `TitleBar` layer that keeps the window
// movable; the row itself holds the library as its icon, each open resume as
// a pill, and the way to start one, with the actions the screen in front has
// at its right. The name of what is shown is the name of its tab.
import { Tab, TitleBar } from "nsh/base";
import { isAvailable } from "nsh/desktop";
import { View } from "nsh";
import { tx } from "../i18n";
import { findResume, historyOf, redo, undo, unsavedResumes } from "../store/library";
import { activeResumeId, closeResume, goToLibrary, openResume, openTabs } from "../store/session";
import type { ButtonVariant } from "../ui";
import type { MenuEntry } from "../ui";
import { Button, DocTab, DropdownMenu, Icon, IconButton } from "../ui";
import { requestExport, requestImport, requestTemplate, showSettings } from "./overlays";
import { newBlankResume } from "./actions";

/** The header's height, in points. The row keeps the room the system's controls need at its left, and nothing in it is taller than 28. */
export const HEADER_ROW = 48;

/** How far the row's content sits from its left edge, past the system's window controls. */
const CONTROLS_ROOM = 88;

/** The tab of the library, among the tabs of the resumes that are open. */
const LIBRARY = "library";

interface TabDef {
  id: string;
  title: string;
  icon?: "layout-grid" | "file-text";
  closable?: boolean;
}

/** The ways to start a resume, as the header's menu and the library's both offer them. */
const startItems = (): MenuEntry[] => [
  { id: "blank", label: tx("library.blankResume"), icon: "file-plus", shortcut: "mod+n" },
  { id: "template", label: tx("library.fromTemplate"), icon: "layout-template" },
  { id: "import", label: tx("library.importFile"), icon: "file-up", shortcut: "mod+i" },
];

/** Starts a resume the way its menu's item says: empty, from a template, or from a file. */
export function startWith(id: string): void {
  if (id === "blank") newBlankResume();
  else if (id === "template") requestTemplate();
  else requestImport();
}

/** The way to start a resume. The header shows it as a plus; the library, as its own button. */
export function NewResumeMenu(props: { testID: string; variant?: ButtonVariant; iconOnly?: boolean }) {
  return <DropdownMenu testID={props.testID} label={tx("library.newResume")} icon="plus" iconOnly={props.iconOnly ?? true} variant={props.variant} items={startItems()} onSelect={startWith} />;
}

export function AppHeader() {
  const tabs = (): TabDef[] => [
    { id: LIBRARY, title: tx("library.title"), icon: "layout-grid" },
    ...openTabs()
      .map((id) => ({ id, resume: findResume(id) }))
      .filter((entry) => entry.resume !== undefined)
      .map((entry) => ({ id: entry.id, title: entry.resume?.name ?? "", icon: "file-text" as const, closable: true })),
  ];
  const active = () => activeResumeId() ?? LIBRARY;
  const resume = () => findResume(activeResumeId() ?? "");
  const history = () => historyOf(activeResumeId() ?? "");

  return (
    <View class="bg-background" testID="app-header">
      <View
        class="relative flex-row items-center gap-2 border-b border-border px-3.5"
        style={{ height: HEADER_ROW, paddingLeft: isAvailable ? CONTROLS_ROOM : undefined }}
        testID="app-tab-strip"
      >
        {/* `TitleBar` keeps the window movable and the system's controls clear of this row */}
        <If when={isAvailable}>
          <TitleBar class="absolute inset-0" testID="app-title-bar" />
        </If>

        {/* The tabs give up their width before they push the actions off the window; past that they are cut, as they were. The way to add one stays outside the cut, where its tip can show. */}
        <View class="min-w-0 shrink flex-row items-center gap-1" testID="doc-tabs">
          <View class="min-w-0 shrink flex-row items-center gap-1 overflow-hidden" testID="doc-tab-list">
            <Each of={tabs()} key={(tab) => tab.id}>
              {(tab) =>
                tab().id === LIBRARY ? (
                  <Tab
                    selected={active() === LIBRARY}
                    onPress={goToLibrary}
                    accessibilityLabel={tab().title}
                    class="group size-7 shrink-0 items-center justify-center rounded-full transition duration-100 hover:bg-accent selected:bg-secondary"
                    testID="tab-library"
                  >
                    <Icon name="layout-grid" size={14} class="tint-muted-foreground group-hover:tint-foreground group-selected:tint-foreground" />
                  </Tab>
                ) : (
                  <DocTab
                    label={tab().title}
                    icon={tab().icon}
                    selected={active() === tab().id}
                    unsaved={unsavedResumes().includes(tab().id)}
                    onPress={() => openResume(tab().id)}
                    onClose={tab().closable ? () => closeResume(tab().id) : undefined}
                    testID={`tab-${tab().id}`}
                  />
                )
              }
            </Each>
          </View>
          <NewResumeMenu testID="new-tab" />
        </View>

        {/* the room between the tabs and the actions moves the window */}
        <View class="min-w-0 flex-1 self-stretch" desktop={{ windowDrag: true }} />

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
