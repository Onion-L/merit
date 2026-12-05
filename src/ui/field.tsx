// Controls of the app's panels, and the rows that name them. Each wraps the
// `nsh/base` element that owns its behavior (press, keyboard, focus); the
// look is the app's, from tokens.
import { Button as BaseButton, Input, Switch } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { isMonth } from "../domain/resume";
import { feedback } from "./motion";

/** The box a control in a panel sits in. */
const control = "flex-1 flex-row items-center rounded-[7px] border bg-surface";
const controlBorder = (invalid?: boolean) => (invalid ? "border-destructive" : "border-input focus-within:border-muted-foreground");

/** A setting of a panel: its name, then its control, which takes the rest of the row. */
export function FieldRow(props: { label: string; /** The row's height in points. */ height?: number; class?: string; children?: JSX.Element; testID?: string }) {
  return (
    <View class={`flex-row items-center gap-2 ${props.class ?? ""}`} style={{ height: props.height }} testID={props.testID}>
      <Text class="shrink-0 text-xs text-muted-foreground">{props.label}</Text>
      {props.children}
    </View>
  );
}

/** The box of a control: the filled, outlined surface the control sits in, with what follows it inside. */
export function FieldControl(props: {
  /** The box's height in points (28). */
  height?: number;
  /** What follows the control inside the box: an icon, a button. */
  trailing?: JSX.Element;
  /** The value does not read as what the field asks for. */
  invalid?: boolean;
  class?: string;
  children?: JSX.Element;
  testID?: string;
}) {
  return (
    <View class={`${control} ${controlBorder(props.invalid)} pl-2 pr-1 transition-colors duration-150 ${props.class ?? ""}`} style={{ height: props.height ?? 28 }} testID={props.testID}>
      {props.children}
      {props.trailing}
    </View>
  );
}

/** One of the values a select offers. */
export interface Option {
  value: string;
  label: string;
}

/** Several lines of text, as typed. */
export function TextArea(props: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** The field's least height in points (84). */
  minHeight?: number;
  /** Drawn without the box of its own: it sits in a card of the panel. */
  plain?: boolean;
  invalid?: boolean;
  accessibilityLabel?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  testID?: string;
}) {
  return (
    <Input
      multiline
      class={`w-full text-xs leading-5 text-foreground placeholder:text-muted-foreground ${props.plain ? "rounded-md bg-transparent px-3 py-2.5" : `rounded-md border bg-surface p-2 ${controlBorder(props.invalid)}`} ${feedback}`}
      style={{ minHeight: props.minHeight ?? 84 }}
      value={props.value}
      placeholder={props.placeholder}
      onChange={(e) => props.onChange(e.value)}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
      autoFocus={props.autoFocus}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    />
  );
}

/** Whether a month field has something in it that is not a month. */
export const monthIsOff = (value: string) => value !== "" && !isMonth(value);

/** A switch, on or off. */
export function Toggle(props: { checked?: boolean; onChange?: (checked: boolean) => void; accessibilityLabel: string; class?: string; testID?: string }) {
  return (
    <Switch
      class={props.class}
      checked={props.checked}
      onChange={(e) => props.onChange?.(e.checked)}
      accessibilityLabel={props.accessibilityLabel}
      trackClass="h-[18px] w-8 rounded-lg bg-secondary p-0.5 transition-colors duration-200 checked:bg-primary"
      thumbClass="size-3 rounded-full bg-muted-foreground shadow-sm transition-transform duration-200 checked:translate-x-4 checked:bg-primary-foreground"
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
            class="-m-[1.5px] size-[25px] items-center justify-center rounded-full border-[1.5px] border-transparent transition-colors duration-150 hover:border-muted-foreground"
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
