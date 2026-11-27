// Press targets: `Button` for actions with a label, `IconButton` for icon-only
// actions. Both wrap `nsh/base`'s press target, which owns press, keyboard,
// focus and accessibility; this layer only gives them the app's look.
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { JSX } from "nsh";
import { Icon } from "./icon";
import type { IconName } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/70 active:bg-secondary/60",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/70",
  outline: "border border-input bg-surface text-foreground hover:bg-accent/60 active:bg-accent",
};

export interface ButtonProps extends Omit<BaseButtonProps, "class"> {
  /** The action's look: the one filled emphasis of a screen (`primary`), a quiet fill, or none. */
  variant?: ButtonVariant;
  /** Layout for the caller to set (width, margins); the look stays here. */
  class?: string;
  children?: JSX.Element;
}

/** An action with a label and, optionally, a leading icon. */
export function Button(props: ButtonProps) {
  const variant = buttonVariants[props.variant ?? "secondary"];
  return (
    <BaseButton
      class={`group h-7 flex-row items-center gap-1.5 rounded-(--radius) px-3 text-[12.5px] ${variant} ${props.class ?? ""}`}
      disabled={props.disabled}
      busy={props.busy}
      onPress={props.onPress}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityHint={props.accessibilityHint}
      tooltip={props.tooltip}
      testID={props.testID}
    >
      {props.children}
    </BaseButton>
  );
}

export interface IconButtonProps {
  /** The icon's name in the app's icon family. */
  icon: IconName;
  /** What screen readers say: an icon-only control has no text of its own. */
  label: string;
  /** The icon's side, in points. */
  iconSize?: number;
  /** The button's side, in points. */
  box?: number;
  /**
   * How being selected shows: `quiet` brightens the icon (the view shown), `filled`
   * fills the button with the primary color (the tool in use).
   */
  variant?: "quiet" | "filled";
  /** The current tool or view. */
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  tooltip?: JSX.Element;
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

/** An action shown by its icon alone. */
export function IconButton(props: IconButtonProps) {
  const variant = props.variant ?? "quiet";
  return (
    <BaseButton
      class={`group flex-row items-center justify-center rounded-lg ${iconButtonBoxes[variant]} ${props.class ?? ""}`}
      style={{ width: props.box ?? 28, height: props.box ?? 28 }}
      accessibilityLabel={props.label}
      disabled={props.disabled}
      selected={props.selected}
      onPress={props.onPress}
      tooltip={props.tooltip}
      testID={props.testID}
    >
      <Icon name={props.icon} size={props.iconSize ?? 15} class={iconButtonIcons[variant]} />
    </BaseButton>
  );
}
