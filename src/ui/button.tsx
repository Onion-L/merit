// Actions with a label and, optionally, a leading icon. `Button` is the one
// way a screen offers an action; `IconButton` the one way it offers one that
// an icon alone says. Both wrap `nsh/base`'s press target, which owns press,
// keyboard, focus and accessibility; this layer only gives them the app's look.
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import { Text, keymap } from "nsh";
import type { JSX } from "nsh";
import { feedback } from "./motion";
import { Icon } from "./icon";
import type { IconName } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
export type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/70",
  outline: "border border-input bg-surface text-foreground hover:bg-accent/60 active:bg-accent",
  danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-7 gap-1.5 px-3 text-[12px]",
  md: "h-8 gap-2 px-3.5 text-[12.5px]",
};

/** An icon takes its button's color, in each look and state. */
const buttonIcons: Record<ButtonVariant, string> = {
  primary: "tint-primary-foreground",
  secondary: "tint-secondary-foreground",
  ghost: "tint-muted-foreground group-hover:tint-foreground",
  outline: "tint-foreground",
  danger: "tint-destructive-foreground",
};

export interface ButtonProps extends Omit<BaseButtonProps, "class"> {
  /** The action's look: the one filled emphasis of a screen (`primary`), a quiet fill, an outline, none, or one that destroys (`danger`). */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The icon before the label. */
  icon?: IconName;
  /** Layout for the caller to set (width, margins); the look stays here. */
  class?: string;
  children?: JSX.Element;
}

/** The look of an action with a label, for a press target of its own: a menu's trigger, a tab that acts like one. */
export function buttonLook(variant: ButtonVariant = "secondary", size: ButtonSize = "sm") {
  return `group flex-row items-center rounded-(--radius) ${buttonSizes[size]} ${buttonVariants[variant]} ${feedback} active:scale-[0.97]`;
}

/** The icon classes that go with `buttonLook`'s variant. */
export function buttonIconLook(variant: ButtonVariant = "secondary") {
  return buttonIcons[variant];
}

/** An action with a label. */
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
      {props.icon ? <Icon name={props.icon} size={props.size === "md" ? 15 : 14} class={buttonIconLook(props.variant)} /> : null}
      {/* A label given as a word is set in a text of its own, in the button's color and size. */}
      {typeof props.children === "string" ? <Text>{props.children}</Text> : props.children}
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
  /** What the pointer learns by resting on the button; a key's name, such as `keymap.label("mod+z")`, is added to it. */
  tooltip?: string;
  /** A key the button's action also has, shown with its tooltip. */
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

/** What the pointer learns by resting on a control that also has a key: its name, and the key as the keyboard writes it. */
const withKey = (tooltip: string, shortcut?: string) => (shortcut ? `${tooltip} (${keymap.label(shortcut)})` : tooltip);

/** An action shown by its icon alone. */
export function IconButton(props: IconButtonProps) {
  const variant = props.variant ?? "quiet";
  const tip = props.tooltip ? withKey(props.tooltip, props.shortcut) : undefined;
  return (
    <BaseButton
      class={`group flex-row items-center justify-center rounded-lg ${iconButtonBoxes[variant]} ${feedback} active:scale-95 ${props.class ?? ""}`}
      style={{ width: props.box ?? 26, height: props.box ?? 26 }}
      accessibilityLabel={props.label}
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

export interface ToolButtonProps {
  /** The icon before the tool's name. */
  icon: IconName;
  /** The tool's name, written out: what a user who does not know the icon reads. */
  label: string;
  /** The tool is on: what it works on already has it, and a press takes it off. Screen readers are told so. */
  on?: boolean;
  /** What activating the tool does, for screen readers. */
  hint?: string;
  disabled?: boolean;
  onPress?: () => void;
  /** What the pointer learns by resting on the button; a key's name, such as `keymap.label("mod+z")`, is added to it. */
  tooltip?: string;
  /** A key the tool also has, shown with its tooltip. */
  shortcut?: string;
  class?: string;
  testID?: string;
}

/** A tool with its name beside its icon, on or off: the one way a panel offers a switch that works on what is selected. */
export function ToolButton(props: ToolButtonProps) {
  const tip = props.tooltip ? withKey(props.tooltip, props.shortcut) : undefined;
  return (
    <BaseButton
      class={`group h-6 flex-row items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground active:scale-95 selected:bg-primary selected:text-primary-foreground selected:hover:bg-primary disabled:opacity-40 ${feedback} ${props.class ?? ""}`}
      accessibilityLabel={props.label}
      accessibilityHint={props.hint}
      selected={props.on}
      disabled={props.disabled}
      onPress={props.onPress}
      tooltip={tip ? <TextTooltip text={tip} /> : undefined}
      testID={props.testID}
    >
      <Icon name={props.icon} size={13} class="tint-muted-foreground group-hover:tint-foreground group-selected:tint-primary-foreground" />
      <Text>{props.label}</Text>
    </BaseButton>
  );
}

/** The look of every tooltip of the app: a control of the kit that has something to say shows it through this. */
export function TextTooltip(props: { text: string }) {
  return (
    <Text class="rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-foreground shadow-menu">
      {props.text}
    </Text>
  );
}
