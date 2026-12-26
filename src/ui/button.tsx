import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import { Text, keymap } from "nsh";
import type { JSX } from "nsh";
import { feedback } from "./motion";
import { Icon } from "./icon";
import type { IconName } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
export type ButtonSize = "xs" | "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/70 selected:bg-primary selected:text-primary-foreground selected:hover:bg-primary/90",
  outline: "border border-input bg-surface text-foreground hover:bg-accent/60 active:bg-accent",
  danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80",
};

const buttonSizes: Record<ButtonSize, string> = {
  xs: "h-[22px] gap-0.5 px-1 text-[11px] leading-4",
  sm: "h-7 gap-1.5 px-3 text-[12px]",
  md: "h-8 gap-2 px-3.5 text-[12.5px]",
};

const buttonIcons: Record<ButtonVariant, string> = {
  primary: "tint-primary-foreground",
  secondary: "tint-secondary-foreground",
  ghost: "tint-muted-foreground group-hover:tint-foreground group-selected:tint-primary-foreground",
  outline: "tint-foreground",
  danger: "tint-destructive-foreground",
};

export interface ButtonProps extends Omit<BaseButtonProps, "class"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  class?: string;
  children?: JSX.Element;
}

export function buttonLook(variant: ButtonVariant = "secondary", size: ButtonSize = "sm") {
  return `group flex-row items-center rounded-(--radius) ${buttonSizes[size]} ${buttonVariants[variant]} ${feedback} active:scale-[0.97]`;
}

export function buttonIconLook(variant: ButtonVariant = "secondary") {
  return buttonIcons[variant];
}

export function Button(props: ButtonProps) {
  return (
    <BaseButton
      class={`${buttonLook(props.variant, props.size)} ${props.class ?? ""}`}
      disabled={props.disabled}
      busy={props.busy}
      onPress={props.onPress}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityHint={props.accessibilityHint}
      tooltip={props.tooltip}
      testID={props.testID}
    >
      {props.icon ? <Icon name={props.icon} size={props.size === "md" ? 15 : props.size === "xs" ? 13 : 14} class={buttonIconLook(props.variant)} /> : null}
      {typeof props.children === "string" ? <Text>{props.children}</Text> : props.children}
    </BaseButton>
  );
}

export interface IconButtonProps {
  icon: IconName;
  label: string;
  hint?: string;
  iconSize?: number;
  box?: number;
  variant?: "quiet" | "filled";
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  tooltip?: string;
  shortcut?: string;
  class?: string;
  testID?: string;
}

const iconButtonBoxes = {
  quiet: "hover:bg-accent active:bg-accent/70",
  filled: "hover:bg-accent active:bg-accent/70 selected:bg-primary",
};

const iconButtonIcons = {
  quiet: "tint-muted-foreground group-hover:tint-foreground group-selected:tint-foreground",
  filled: "tint-muted-foreground group-hover:tint-foreground group-selected:tint-primary-foreground",
};

const withKey = (tooltip: string, shortcut?: string) => (shortcut ? `${tooltip} (${keymap.label(shortcut)})` : tooltip);

export function IconButton(props: IconButtonProps) {
  const variant = props.variant ?? "quiet";
  const tip = props.tooltip ? withKey(props.tooltip, props.shortcut) : undefined;
  return (
    <BaseButton
      class={`group flex-row items-center justify-center rounded-lg ${iconButtonBoxes[variant]} ${feedback} active:scale-95 ${props.class ?? ""}`}
      style={{ width: props.box ?? 26, height: props.box ?? 26 }}
      accessibilityLabel={props.label}
      accessibilityHint={props.hint}
      disabled={props.disabled}
      selected={props.selected}
      onPress={props.onPress}
      tooltip={tip ? <TextTooltip text={tip} /> : undefined}
      testID={props.testID}
    >
      <Icon name={props.icon} size={props.iconSize ?? 15} class={iconButtonIcons[variant]} />
    </BaseButton>
  );
}

export function TextTooltip(props: { text: string }) {
  return (
    <Text class="rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-foreground shadow-menu">
      {props.text}
    </Text>
  );
}
