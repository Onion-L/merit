// The window's title bar: the brand, the tabs, and the actions every screen has.
import { TitleBar } from "nsh/base";
import { titleBar } from "nsh/desktop";
import { Text, View } from "nsh";
import { BrandText, Button, DocTab, Icon, IconButton } from "../ui";
import type { IconName } from "../ui";

export interface TitleTab<T extends string = string> {
  id: T;
  title: string;
  icon?: IconName;
}

export function AppTitleBar<T extends string>(props: {
  tabs: readonly TitleTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  testID?: string;
}) {
  return (
    <TitleBar
      class="h-12 flex-row items-center gap-6 border-b border-titlebar-border bg-titlebar"
      style={{ paddingRight: 18 }}
      testID={props.testID}
    >
      {/* The system's window controls sit at the bar's left end on the desktops, and `TitleBar` keeps
          this content clear of them; elsewhere the content starts at the bar's own inset. */}
      <View class="flex-row items-center gap-3.5" style={{ paddingLeft: titleBar().left > 0 ? 0 : 18 }} testID="brand">
        <Icon name="feather" size={17} class="tint-foreground" />
        <BrandText>merit</BrandText>
      </View>
      <View class="min-w-0 flex-row items-center gap-1 overflow-hidden" testID="doc-tabs">
        <Each of={props.tabs} key={(tab) => tab.id}>
          {(tab) => (
            <DocTab
              label={tab().title}
              icon={tab().icon}
              selected={props.active === tab().id}
              onPress={() => props.onSelect(tab().id)}
              testID={`tab-${tab().id}`}
            />
          )}
        </Each>
        <IconButton icon="plus" iconSize={14} label="新建" testID="new-tab" />
      </View>
      <View class="flex-1" />
      <View class="flex-row items-center gap-3" testID="title-actions">
        <View class="flex-row items-center gap-px">
          <IconButton icon="undo-2" box={24} label="撤销" testID="undo" />
          <IconButton icon="redo-2" box={24} label="重做" testID="redo" />
        </View>
        <Button variant="primary" accessibilityLabel="导出" testID="export">
          <Icon name="download" size={12} class="tint-primary-foreground" />
          <Text>导出</Text>
        </Button>
        <IconButton icon="settings-2" iconSize={16} box={24} label="设置" class="-ml-2" testID="settings" />
      </View>
    </TitleBar>
  );
}
