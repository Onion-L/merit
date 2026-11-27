// The editor's left panel: the way back, what the panel shows, the page's
// layout, the portrait and the resume's fields.
import { Image, Scroll, Text, View } from "nsh";
import type { Accessor, JSX, StyleProp, ViewStyle } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { customFields, fields, pageLayouts, sidebarViews } from "../data/editor";
import type { Field } from "../data/editor";
import type { Resume } from "../data/resume";
import {
  Button,
  FieldControl,
  Icon,
  IconButton,
  SectionHeader,
  SegmentedControl,
  TextField,
  Toggle,
} from "../ui";

/** One of the three places the head of the resume can sit, drawn as its lines. */
function LayoutOption(props: { id: string; label: string; selected?: boolean; onPress?: () => void }) {
  const line = "h-0.5 rounded-full bg-muted-foreground group-selected:bg-foreground";
  const side = { left: "items-start", center: "items-center", right: "items-end" }[props.id];
  return (
    <Tab
      class="group h-[60px] flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-transparent hover:bg-accent selected:border-input selected:bg-surface"
      selected={props.selected}
      onPress={props.onPress}
      accessibilityLabel={props.label}
      testID={`layout-${props.id}`}
    >
      <View class={`w-4 flex-col gap-0.5 ${side}`}>
        <View class="flex-row items-center gap-0.5">
          {props.id === "right" ? null : (
            <View class="size-1 rounded-full bg-muted-foreground group-selected:bg-foreground" />
          )}
          <View class={`${line} w-2.5`} />
        </View>
        <View class={`${line} w-2`} />
      </View>
      <Text class="text-[10.5px] leading-3 text-muted-foreground group-selected:font-medium group-selected:text-foreground">
        {props.label}
      </Text>
    </Tab>
  );
}

/** A field of the resume: its name, a box to edit it in, and whether the paper shows it. */
function FieldEntry(props: { field: Field }) {
  return (
    <View class="h-11 flex-row items-center gap-1 px-1.5" testID={`field-${props.field.id}`}>
      <Text class="mr-0.5 w-[46px] shrink-0 whitespace-nowrap text-xs text-muted-foreground">{props.field.label}</Text>
      <FieldControl
        height={34}
        class="pl-1.5 pr-0"
        trailing={<IconButton icon="eye" iconSize={13} box={13} label={`在简历中显示${props.field.label}`} />}
      >
        <TextField
          value={props.field.value}
          placeholder={props.field.placeholder}
          accessibilityLabel={props.field.label}
          testID={`input-${props.field.id}`}
        />
      </FieldControl>
      <View class="w-[13px] shrink-0">
        {props.field.removable ? (
          <IconButton icon="trash-2" iconSize={13} box={13} label={`删除${props.field.label}`} />
        ) : null}
      </View>
    </View>
  );
}

export interface FieldsSidebarProps {
  resume: Resume;
  /** What the panel shows: `fields` or `outline`. */
  view: Accessor<string>;
  onViewChange: (id: string) => void;
  /** Where the head of the resume sits on the page. */
  layout: Accessor<string>;
  onLayoutChange: (id: string) => void;
  showTags: Accessor<boolean>;
  onShowTagsChange: (shown: boolean) => void;
  onBack: () => void;
  /** Layout for the page to set: the panel's width, whether it is shown. */
  style?: StyleProp<ViewStyle>;
  classList?: Record<string, boolean | null | undefined>;
  testID?: string;
}

export function FieldsSidebar(props: FieldsSidebarProps) {
  return (
    <Scroll
      class="shrink-0 border-r border-border bg-sidebar"
      style={props.style}
      classList={props.classList}
      contentClass="px-2.5 pb-3.5 pt-1.5"
      testID={props.testID}
    >
      <Button
        variant="ghost"
        class="h-9 justify-start gap-1.5 px-2 hover:bg-transparent hover:text-foreground"
        accessibilityLabel="返回主页"
        onPress={props.onBack}
        testID="back"
      >
        <Icon name="arrow-left" size={13} class="tint-muted-foreground group-hover:tint-foreground" />
        <Text class="text-[12.5px]">Back</Text>
      </Button>

      <SegmentedControl
        items={sidebarViews}
        value={props.view()}
        onChange={props.onViewChange}
        accessibilityLabel="侧栏视图"
        testID="sidebar-view"
      />

      <SectionHeader title="Page Layout" class="h-[38px] px-1" testID="section-layout" />
      <Tabs orientation="horizontal" accessibilityLabel="对齐" class="flex-row gap-2 p-1" testID="page-layout">
        <Each of={pageLayouts} key={(layout) => layout.id}>
          {(layout) => (
            <LayoutOption
              id={layout().id}
              label={layout().label}
              selected={props.layout() === layout().id}
              onPress={() => props.onLayoutChange(layout().id)}
            />
          )}
        </Each>
      </Tabs>

      <SectionHeader title="Avatar" class="h-[38px] px-1" testID="section-avatar" />
      <View class="flex-row items-center gap-2 px-1 py-1.5" testID="avatar">
        <Image src={props.resume.photo} class="size-11 shrink-0 rounded-md" />
        <View class="flex-1" />
        <IconButton icon="link" iconSize={14} box={22} label="更换头像" />
        <IconButton icon="eye" iconSize={14} box={22} label="在简历中显示头像" />
      </View>

      <SectionHeader title="Basic Fields" class="h-[38px] px-1" testID="section-fields" />
      <View class="flex-col gap-[7px] px-1 py-0.5" testID="fields">
        <Each of={fields} key={(field) => field.id}>{(field) => <FieldEntry field={field()} />}</Each>
      </View>

      <SectionHeader title="Custom Fields" class="h-[38px] px-1" testID="section-custom" />
      <View class="flex-row items-center gap-1.5 p-1" testID="custom-fields">
        <Each of={customFields}>
          {(name) => (
            <Button
              variant="outline"
              class="h-auto rounded-md px-2.5 py-[5px] text-[11.5px]"
              accessibilityLabel={`添加${name()}字段`}
            >
              <Text>{name()}</Text>
            </Button>
          )}
        </Each>
        <Toggle
          checked={props.showTags()}
          onChange={props.onShowTagsChange}
          accessibilityLabel="显示标签"
          class="ml-1"
          testID="show-tags"
        />
        <Text class="text-[10.5px] text-muted-foreground">Show tags</Text>
      </View>
    </Scroll>
  );
}
