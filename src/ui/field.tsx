// Controls of the editor's panels, and the rows that name them. Each wraps
// the `nsh/base` element that owns its behavior; the look is the app's.
import { Button as BaseButton, Input, Switch } from "nsh/base";
import type { InputProps } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { Icon } from "./icon";
import { Label } from "./typography";

/** A setting of a panel: its name, then its control, which takes the rest of the row. */
export function FieldRow(props: {
  label: string;
  /** The row's height in points. */
  height?: number;
  class?: string;
  children?: JSX.Element;
  testID?: string;
}) {
  return (
    <View
      class={`flex-row items-center gap-2 ${props.class ?? ""}`}
      style={{ height: props.height }}
      testID={props.testID}
    >
      <Label class="shrink-0">{props.label}</Label>
      {props.children}
    </View>
  );
}

/** The box of a control in a panel: the filled, outlined surface the control sits in. */
export function FieldControl(props: {
  /** The box's height in points (28). */
  height?: number;
  /** What follows the control inside the box: an icon, a stepper. */
  trailing?: JSX.Element;
  class?: string;
  children?: JSX.Element;
  testID?: string;
}) {
  return (
    <View
      class={`h-7 min-w-0 flex-1 flex-row items-center rounded-[7px] border border-input bg-surface pl-2 focus-within:border-muted-foreground ${props.class ?? ""}`}
      style={{ height: props.height }}
      testID={props.testID}
    >
      {props.children}
      {props.trailing}
    </View>
  );
}

export interface TextFieldProps extends Omit<InputProps, "class" | "children" | "style"> {
  class?: string;
}

/** A one-line text field, without a box of its own: `FieldControl` draws the box. */
export function TextField(props: TextFieldProps) {
  return (
    <Input
      class={`min-w-0 flex-1 text-xs text-foreground placeholder:text-muted-foreground ${props.class ?? ""}`}
      value={props.value}
      defaultValue={props.defaultValue}
      placeholder={props.placeholder}
      onChange={props.onChange}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
      onSubmit={props.onSubmit}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    />
  );
}

/** A field that holds one of a few values, and opens them when pressed. */
export function SelectField(props: {
  value: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  class?: string;
  testID?: string;
}) {
  return (
    <BaseButton
      class={`group h-7 min-w-0 flex-1 flex-row items-center justify-between gap-2 rounded-[7px] border border-input bg-surface pl-2 pr-[5px] hover:border-muted-foreground ${props.class ?? ""}`}
      onPress={props.onPress}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    >
      <Text class="truncate text-xs text-foreground">{props.value}</Text>
      <Icon name="chevrons-up-down" size={11} class="tint-muted-foreground group-hover:tint-foreground" />
    </BaseButton>
  );
}

/** A field that holds a number, stepped up and down at its end. */
export function StepperField(props: {
  value: string;
  accessibilityLabel?: string;
  class?: string;
  testID?: string;
}) {
  return (
    <View
      class={`h-7 min-w-0 flex-1 flex-row items-center rounded-[7px] border border-input bg-surface pl-2 pr-[3px] ${props.class ?? ""}`}
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel}
    >
      <Text class="flex-1 text-xs text-foreground">{props.value}</Text>
      <View class="flex-col items-center gap-px">
        <Icon name="chevron-up" size={9} class="tint-muted-foreground" />
        <Icon name="chevron-down" size={9} class="tint-muted-foreground" />
      </View>
    </View>
  );
}

/** A switch, on or off. */
export function Toggle(props: {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  accessibilityLabel: string;
  class?: string;
  testID?: string;
}) {
  return (
    <Switch
      class={props.class}
      checked={props.checked}
      onChange={(e) => props.onChange?.(e.checked)}
      accessibilityLabel={props.accessibilityLabel}
      trackClass="h-[18px] w-8 rounded-lg bg-secondary p-0.5 transition-colors checked:bg-primary"
      thumbClass="size-3 rounded-full bg-muted-foreground transition-transform checked:translate-x-4 checked:bg-primary-foreground"
      testID={props.testID}
    />
  );
}

export interface Swatch {
  id: string;
  /** A CSS color: the swatch is data, a color the user picks. */
  value: string;
}

/** Colors to pick from, in rows of 7; the chosen one is ringed. */
export function ColorSwatches(props: {
  swatches: readonly Swatch[];
  value: string;
  onChange?: (id: string) => void;
  accessibilityLabel: string;
  class?: string;
  testID?: string;
}) {
  return (
    <View class={`grid w-full grid-cols-7 gap-2 ${props.class ?? ""}`} testID={props.testID}>
      <Each of={props.swatches} key={(swatch) => swatch.id}>
        {(swatch) => (
          <BaseButton
            class="-m-[1.5px] size-[25px] items-center justify-center rounded-full border-[1.5px] border-transparent hover:border-muted-foreground"
            classList={{ "border-foreground": props.value === swatch().id, "hover:border-muted-foreground": props.value !== swatch().id }}
            onPress={() => props.onChange?.(swatch().id)}
            accessibilityLabel={`${props.accessibilityLabel} ${swatch().id}`}
            testID={`${props.testID}-${swatch().id}`}
          >
            <View
              class="rounded-full"
              classList={{ "size-4 ring-2 ring-sidebar": props.value === swatch().id, "size-[22px]": props.value !== swatch().id }}
              style={{ backgroundColor: swatch().value }}
            />
          </BaseButton>
        )}
      </Each>
    </View>
  );
}
