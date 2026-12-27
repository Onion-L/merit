import { Button as BaseButton, Menu, MenuItem, MenuSeparator } from "nsh/base";
import { Text, keymap } from "nsh";
import type { JSX } from "nsh";
import { buttonIconLook, buttonLook, TextTooltip } from "./button";
import type { ButtonSize, ButtonVariant } from "./button";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback, popupMotion } from "./motion";

export interface MenuEntry {
  id: string;
  label: string;
  icon?: IconName;
  destructive?: boolean;
  disabled?: boolean;
  separated?: boolean;
  shortcut?: string;
}

export interface MenuProps {
  items: readonly MenuEntry[];
  onSelect: (id: string) => void;
  label: string;
  icon?: IconName;
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  wrapLabels?: boolean;
  chevron?: boolean;
  selected?: boolean;
  tooltip?: string;
  align?: "start" | "end";
  width?: number;
  disabled?: boolean;
  class?: string;
  testID?: string;
}

const look = "flex-row items-center gap-2 rounded-md px-2 text-xs text-foreground";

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
      popupClass={`flex-col rounded-lg border border-border bg-surface p-1 shadow-menu ${props.wrapLabels ? "max-w-[300px]" : ""}`}
      {...popupMotion(props.align ?? "start")}
      trigger={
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
            <Icon name={props.icon ?? "ellipsis"} size={props.chevron ? iconSize : 16} class={props.chevron ? tint : "tint-muted-control group-hover:tint-foreground"} testID={props.testID ? `${props.testID}-icon-${props.icon ?? "ellipsis"}` : undefined} />
          ) : null}
          {!props.iconOnly || props.chevron ? <Icon name="chevron-down" size={chevronSize} class={tint} /> : null}
        </BaseButton>
      }
    >
      {props.items.map((item) => [
        item.separated ? <MenuSeparator class="my-1 h-px bg-border" /> : null,
        <MenuItem
          class={`${look} ${props.wrapLabels ? "min-h-7 py-1.5" : "h-7"} ${feedback} hover:bg-accent focus:bg-accent active:bg-accent/70 disabled:opacity-40 ${item.destructive ? "text-destructive hover:bg-destructive/10 focus:bg-destructive/10" : ""}`}
          disabled={item.disabled}
          onSelect={() => props.onSelect(item.id)}
          accessibilityLabel={item.label}
          testID={`${props.testID}-${item.id}`}
        >
          {item.icon ? <Icon name={item.icon} size={14} class={item.destructive ? "tint-destructive" : "tint-muted-control"} /> : null}
          <Text class={props.wrapLabels ? "min-w-0 flex-1 leading-4" : "flex-1 whitespace-nowrap"}>{item.label}</Text>
          {item.shortcut ? <Text class="ml-4 text-[11px] text-faint-foreground">{keymap.label(item.shortcut)}</Text> : null}
        </MenuItem>,
      ])}
    </Menu>
  );
}
