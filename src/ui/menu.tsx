// A list of actions that opens under what triggers it: a card's menu, a sort
// menu, the way to add a resume. Wraps `nsh/base`'s menu, which owns opening,
// the keyboard through its items and dismissing; the trigger is the menu's
// own press target, dressed here in a button's look.
import { Button as BaseButton, Menu, MenuItem, MenuSeparator } from "nsh/base";
import { Text, keymap } from "nsh";
import type { JSX } from "nsh";
import { buttonIconLook, buttonLook, TextTooltip } from "./button";
import type { ButtonSize, ButtonVariant } from "./button";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback } from "./motion";

export interface MenuEntry {
  id: string;
  label: string;
  icon?: IconName;
  /** An action that destroys: set in the destructive color. */
  destructive?: boolean;
  disabled?: boolean;
  /** A line above the item. */
  separated?: boolean;
  /** A keystroke the action also has, as `keymap` writes them (`"mod+e"`), shown at the item's end. */
  shortcut?: string;
}

export interface MenuProps {
  items: readonly MenuEntry[];
  onSelect: (id: string) => void;
  /** The trigger's label, and its icon. */
  label: string;
  icon?: IconName;
  /** The trigger's look; a chevron follows the label. */
  variant?: ButtonVariant;
  /** The trigger's size (`"sm"` by default). */
  size?: ButtonSize;
  /** The icon alone triggers the menu (`icon`, or an ellipsis when there is none), with the label for screen readers and for the pointer that rests on it. */
  iconOnly?: boolean;
  /** Shows the dropdown chevron even when `iconOnly` is set. */
  chevron?: boolean;
  /** Whether the trigger is shown in its active/selected state. */
  selected?: boolean;
  /** Tooltip shown when hovering the trigger. */
  tooltip?: string;
  /** How the list lines up with its trigger; it drops below it. */
  align?: "start" | "end";
  /** The list's width in points (200). */
  width?: number;
  disabled?: boolean;
  class?: string;
  testID?: string;
}

const look = "h-7 flex-row items-center gap-2 rounded-md px-2 text-xs text-foreground";

/** A menu of actions under a trigger that looks like a button. */
export function DropdownMenu(props: MenuProps) {
  const tint = buttonIconLook(props.variant ?? "secondary");
  const variant = props.variant ?? "secondary";
  const size = props.size ?? "sm";
  const solo = props.iconOnly === true && props.chevron !== true;
  const iconSize = size === "xs" ? 13 : 14;
  const chevronSize = size === "xs" ? 10 : 13;
  const tip = props.tooltip ?? (props.iconOnly ? props.label : undefined);
  return (
    <Menu
      placement="bottom"
      align={props.align ?? "start"}
      offset={4}
      popupClass="flex-col rounded-lg border border-border bg-surface p-1 shadow-menu transition-all duration-150"
      popupStartingClass="scale-95 opacity-0"
      popupEndingClass="scale-95 opacity-0"
      trigger={
        // A press target of its own, so that it is one for a press, a finger and a screen reader alike.
        <BaseButton
          class={`group ${buttonLook(variant, size)} ${solo ? "w-7 justify-center px-0" : ""} ${props.disabled ? "pointer-events-none opacity-40" : ""} ${props.class ?? ""}`}
          accessibilityLabel={props.iconOnly ? props.label : undefined}
          tooltip={tip ? <TextTooltip text={tip} /> : undefined}
          selected={props.selected}
          disabled={props.disabled}
          testID={props.testID}
        >
          {props.icon && !props.iconOnly ? <Icon name={props.icon} size={iconSize} class={tint} /> : null}
          {props.iconOnly ? null : <Text class={size === "xs" ? "tabular-nums" : undefined}>{props.label}</Text>}
          {props.iconOnly ? (
            // The icon carries its name, so that a test can tell which one the trigger shows.
            <Icon name={props.icon ?? "ellipsis"} size={props.chevron ? iconSize : 16} class={props.chevron ? tint : "tint-muted-foreground group-hover:tint-foreground"} testID={props.testID ? `${props.testID}-icon-${props.icon ?? "ellipsis"}` : undefined} />
          ) : null}
          {!props.iconOnly || props.chevron ? <Icon name="chevron-down" size={chevronSize} class={tint} /> : null}
        </BaseButton>
      }
    >
      {props.items.map((item) => [
        item.separated ? <MenuSeparator class="my-1 h-px bg-border" /> : null,
        <MenuItem
          class={`${look} ${feedback} hover:bg-accent focus:bg-accent active:bg-accent/70 disabled:opacity-40 ${item.destructive ? "text-destructive hover:bg-destructive/10 focus:bg-destructive/10" : ""}`}
          disabled={item.disabled}
          onSelect={() => props.onSelect(item.id)}
          accessibilityLabel={item.label}
          testID={`${props.testID}-${item.id}`}
        >
          {item.icon ? <Icon name={item.icon} size={14} class={item.destructive ? "tint-destructive" : "tint-muted-foreground"} /> : null}
          <Text class="flex-1 whitespace-nowrap">{item.label}</Text>
          {item.shortcut ? <Text class="ml-4 text-[11px] text-faint-foreground">{keymap.label(item.shortcut)}</Text> : null}
        </MenuItem>,
      ])}
    </Menu>
  );
}
