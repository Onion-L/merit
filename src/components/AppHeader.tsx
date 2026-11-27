// The top of the window: on the desktops a slim title bar with the system's
// window controls and the document's name, and under it, everywhere, the strip
// of the window's tabs with the actions every screen has. The web has no window
// controls, so it has no title row: the current tab names what is shown.
import { TitleBar } from "nsh/base";
import { isAvailable } from "nsh/desktop";
import { Text, View } from "nsh";
import type { IconName } from "../ui";
import { Button, DocTab, Icon, IconButton } from "../ui";

/** Each row's height, in points: the system's own title bar, and the tabs'. */
export const TITLE_ROW = 28;
export const TAB_ROW = 28;

export interface HeaderTab<T extends string = string> {
  id: T;
  title: string;
  icon?: IconName;
  /** A document's tab offers a close button; the Home screen's does not. */
  closable?: boolean;
}

export function AppHeader<T extends string>(props: {
  tabs: readonly HeaderTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  onClose?: (id: T) => void;
  /** What the title bar says: the name of what is shown. */
  title: string;
  onNew?: () => void;
  testID?: string;
}) {
  return (
    <View class="flex-col" testID={props.testID}>
      {/* `TitleBar` keeps the window movable and its controls clear of this content */}
      <If when={isAvailable}>
        <TitleBar
          class="relative flex-row items-center border-b border-border bg-sidebar"
          style={{ height: TITLE_ROW }}
          testID="app-title-bar"
        >
          {/* centered in the window, however wide the controls leave the row */}
          <View class="pointer-events-none absolute inset-x-0 inset-y-0 flex-row items-center justify-center">
            <Text class="text-[13px] font-medium text-foreground" testID="window-title">{props.title}</Text>
          </View>
        </TitleBar>
      </If>

      <View
        class="flex-row items-stretch border-b border-border bg-background"
        style={{ height: TAB_ROW }}
        testID="app-tab-strip"
      >
        <View class="min-w-0 flex-row items-stretch overflow-hidden" testID="doc-tabs">
          <Each of={props.tabs} key={(tab) => tab.id}>
            {(tab) => (
              <DocTab
                label={tab().title}
                icon={tab().icon}
                height={TAB_ROW}
                selected={props.active === tab().id}
                onPress={() => props.onSelect(tab().id)}
                onClose={tab().closable ? () => props.onClose?.(tab().id) : undefined}
                testID={`tab-${tab().id}`}
              />
            )}
          </Each>
          <IconButton
            icon="plus"
            iconSize={14}
            box={TAB_ROW}
            label="新建"
            onPress={props.onNew}
            class="self-center"
            testID="new-tab"
          />
        </View>

        {/* the room between the tabs and the actions moves the window */}
        <View class="flex-1" desktop={{ windowDrag: true }} />

        <View class="flex-row items-center gap-2 pr-2" testID="title-actions">
          <IconButton icon="undo-2" box={24} label="撤销" testID="undo" />
          <IconButton icon="redo-2" box={24} label="重做" testID="redo" />
          <Button variant="primary" class="h-6" accessibilityLabel="导出" testID="export">
            <Icon name="download" size={12} class="tint-primary-foreground" />
            <Text>导出</Text>
          </Button>
          <IconButton icon="settings-2" iconSize={16} box={24} label="设置" testID="settings" />
          <IconButton icon="chevron-down" iconSize={14} box={24} label="所有标签页" testID="all-tabs" />
        </View>
      </View>
    </View>
  );
}
