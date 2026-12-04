// Ways to choose one of a few things: `DocTab` in the window's tab strip,
// `PillTabs` as a filter, `SegmentedControl` inside a panel. Each tab is
// `nsh/base`'s `Tab`, which owns press, keyboard and the selected state; the
// list is its `Tabs`, so the arrow keys move between them.
import { Tab, Tabs } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { tx } from "../i18n";
import { IconButton } from "./button";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback } from "./motion";

export interface Choice {
  id: string;
  label: string;
  icon?: IconName;
}

const quietText = "text-muted-foreground group-hover:text-foreground group-selected:text-foreground";
const quietIcon = "tint-muted-foreground group-hover:tint-foreground group-selected:tint-foreground";

/** The choice's icon, when it has one. */
const choiceIcon = (icon: IconName | undefined, size: number) =>
  icon ? <Icon name={icon} size={size} class={quietIcon} /> : null;

/** A document's tab in the window's tab strip: its icon and name, and a way to close it. The current one is a filled pill; another keeps quiet until the pointer rests on it. A long name is cut, and tabs give up their width to fit beside one another. A dot says the document has changes not written yet. */
export function DocTab(props: {
  label: string;
  icon?: IconName;
  selected?: boolean;
  /** Changes not written yet, said with a dot. */
  unsaved?: boolean;
  onPress?: () => void;
  /** Offered when the document can be closed. */
  onClose?: () => void;
  class?: string;
  testID?: string;
}) {
  return (
    <Tab
      class={`group h-7 flex-row items-center gap-1.5 rounded-full pl-2.5 pr-1.5 ${feedback} hover:bg-accent selected:bg-secondary ${props.onClose ? "min-w-[88px] max-w-[240px] shrink" : "shrink-0"} ${props.class ?? ""}`}
      selected={props.selected}
      onPress={props.onPress}
      accessibilityLabel={props.label}
      testID={props.testID}
    >
      {props.icon ? <Icon name={props.icon} size={14} class={quietIcon} /> : null}
      <Text class={`min-w-0 truncate text-[13px] leading-4 group-selected:font-medium ${props.onClose ? "flex-1" : "shrink"} ${quietText}`}>{props.label}</Text>
      <If when={props.unsaved}>
        <View class="size-1.5 shrink-0 rounded-full bg-muted-foreground" testID={props.testID ? `${props.testID}-unsaved` : undefined} />
      </If>
      {props.onClose ? (
        <IconButton
          icon="x"
          iconSize={12}
          box={18}
          label={tx("common.closeNamed", { name: props.label })}
          onPress={props.onClose}
          class="-mr-0.5 ml-auto shrink-0"
          testID={`${props.testID}-close`}
        />
      ) : null}
    </Tab>
  );
}

/** The tabs of a list, as pills; the current one is filled. */
export function PillTabs(props: {
  items: readonly Choice[];
  value: string;
  onChange?: (id: string) => void;
  /** What screen readers call the list ("筛选"). */
  accessibilityLabel: string;
  class?: string;
  testID?: string;
}) {
  return (
    <Tabs
      orientation="horizontal"
      accessibilityLabel={props.accessibilityLabel}
      class={`flex-row items-center gap-[22px] ${props.class ?? ""}`}
      testID={props.testID}
    >
      <Each of={props.items} key={(item) => item.id}>
        {(item) => (
          <Tab
            selected={props.value === item().id}
            onPress={() => props.onChange?.(item().id)}
            class={`group rounded-full px-3 py-1.5 text-[13px] hover:text-foreground selected:bg-muted ${quietText}`}
            testID={`${props.testID}-${item().id}`}
          >
            <Text>{item().label}</Text>
          </Tab>
        )}
      </Each>
    </Tabs>
  );
}

const segmentedSizes = {
  /** A panel's main switch: 34-point segments in a 40-point track. */
  md: { track: "rounded-[10px] gap-[3px] p-[3px]", segment: "rounded-lg", height: 34, text: "text-xs leading-4", icon: 12 },
  /** A setting's value, beside its name: 24-point segments in a 28-point track. */
  sm: { track: "rounded-[7px] gap-0.5 p-0.5", segment: "rounded-[5px]", height: 24, text: "text-[11px] leading-4", icon: 11 },
};

/** One of a few mutual choices, laid in a track: a panel's view, or a setting's value. */
export function SegmentedControl(props: {
  items: readonly Choice[];
  value: string;
  onChange?: (id: string) => void;
  /** What screen readers call the group ("对齐"). */
  accessibilityLabel: string;
  size?: keyof typeof segmentedSizes;
  class?: string;
  testID?: string;
}) {
  const size = segmentedSizes[props.size ?? "md"];
  return (
    <Tabs
      orientation="horizontal"
      accessibilityLabel={props.accessibilityLabel}
      class={`flex-row flex-1 bg-secondary ${size.track} ${props.class ?? ""}`}
      testID={props.testID}
    >
      <Each of={props.items} key={(item) => item.id}>
        {(item) => (
          <Tab
            selected={props.value === item().id}
            onPress={() => props.onChange?.(item().id)}
            accessibilityLabel={item().label}
            class={`group flex-1 flex-row items-center justify-center gap-[5px] hover:text-foreground selected:bg-surface ${size.segment} ${quietText}`}
            style={{ height: size.height }}
            testID={`${props.testID}-${item().id}`}
          >
            {choiceIcon(item().icon, size.icon)}
            <Text class={`${size.text} group-selected:font-medium`}>{item().label}</Text>
          </Tab>
        )}
      </Each>
    </Tabs>
  );
}
