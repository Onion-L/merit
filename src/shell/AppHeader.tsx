import { Tab, TitleBar } from "nsh/base";
import { isAvailable } from "nsh/desktop";
import { View, windowSize } from "nsh";
import { tx } from "../i18n";
import { findResume, historyOf, redo, undo, unsavedResumes } from "../store/library";
import { activeResumeId, goToLibrary, openResume, openTabs } from "../store/session";
import type { ButtonVariant } from "../ui";
import type { MenuEntry } from "../ui";
import { Button, DocTab, DropdownMenu, Icon, IconButton } from "../ui";
import { requestExport, requestImport, requestTemplate, showSettings } from "./overlays";
import { closeTab, newBlankResume } from "./actions";

export const HEADER_ROW = 48;

const CONTROLS_ROOM = 88;

const LIBRARY = "library";

interface TabDef {
  id: string;
  title: string;
  icon?: "layout-grid" | "file-text";
  closable?: boolean;
}

const startItems = (): MenuEntry[] => [
  { id: "blank", label: tx("library.blankResume"), icon: "file-plus", shortcut: "mod+n" },
  { id: "template", label: tx("library.fromTemplate"), icon: "layout-template" },
  { id: "import", label: tx("library.importFile"), icon: "file-up", shortcut: "mod+i" },
];

export function startWith(id: string): void {
  if (id === "blank") newBlankResume();
  else if (id === "template") requestTemplate();
  else requestImport();
}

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
  const compact = () => windowSize().width < 440;
  const capacity = () => {
    const left = isAvailable ? CONTROLS_ROOM : 14;
    const controls = resume() ? 276 : 240;
    return Math.max(1, Math.floor((windowSize().width - left - controls) / 92));
  };
  const visible = () => {
    const all = tabs();
    if (all.length - 1 <= capacity()) return all;
    const count = Math.max(1, capacity() - 1);
    const current = all.findIndex((tab) => tab.id === active());
    const start = Math.max(1, current - count + 1);
    return [all[0], ...all.slice(start, start + count)];
  };

  return (
    <View class="bg-background" testID="app-header">
      <View
        class={`relative flex-row items-center border-b border-border ${compact() ? "gap-1 px-2" : "gap-2 px-3.5"}`}
        style={{ height: HEADER_ROW, paddingLeft: isAvailable ? CONTROLS_ROOM : undefined }}
        testID="app-tab-strip"
      >
        <If when={isAvailable}>
          <TitleBar class="absolute inset-0" testID="app-title-bar" />
        </If>

        <View class="min-w-0 shrink flex-row items-center gap-1" testID="doc-tabs">
          <View class="min-w-0 shrink flex-row items-center gap-1 overflow-hidden" testID="doc-tab-list">
            <Each of={visible()} key={(tab) => tab.id}>
              {(tab) =>
                tab().id === LIBRARY ? (
                  <Tab
                    selected={active() === LIBRARY}
                    onPress={goToLibrary}
                    accessibilityLabel={tab().title}
                    class="group size-7 shrink-0 items-center justify-center rounded-full transition duration-100 hover:bg-accent selected:bg-secondary"
                    testID="tab-library"
                  >
                    <Icon name="layout-grid" size={14} class="tint-muted-control group-hover:tint-foreground group-selected:tint-foreground" />
                  </Tab>
                ) : (
                  <DocTab
                    label={tab().title}
                    icon={compact() ? undefined : tab().icon}
                    selected={active() === tab().id}
                    unsaved={unsavedResumes().includes(tab().id)}
                    onPress={() => openResume(tab().id)}
                    onClose={tab().closable ? () => void closeTab(tab().id) : undefined}
                    testID={`tab-${tab().id}`}
                  />
                )
              }
            </Each>
          </View>
          <If when={openTabs().length > capacity()}>
            <DropdownMenu
              testID="more-tabs"
              label={tx("tab.all")}
              icon="chevron-down"
              iconOnly
              wrapLabels
              items={tabs().slice(1).map((tab) => ({
                id: tab.id,
                label: tab.title,
                icon: tab.id === active() ? "check" : "file-text",
              }))}
              onSelect={openResume}
            />
          </If>
          <NewResumeMenu testID="new-tab" />
        </View>

        <View class="min-w-0 flex-1 self-stretch" desktop={{ windowDrag: true }} />

        <View class={`flex-row items-center ${compact() ? "gap-1" : "gap-2"}`} testID="title-actions">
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
            <If when={compact()} else={
              <Button variant="primary" size="sm" icon="download" onPress={() => requestExport(activeResumeId() ?? "")} testID="export">
                {tx("export.title")}
              </Button>
            }>
              <IconButton icon="download" box={28} label={tx("export.title")} tooltip={tx("export.title")} onPress={() => requestExport(activeResumeId() ?? "")} testID="export" />
            </If>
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
