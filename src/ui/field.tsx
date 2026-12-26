// Controls of the app's panels, and the rows that name them. Each wraps the
// `nsh/base` element that owns its behavior (press, keyboard, focus); the
// look is the app's, from tokens.
import { Button as BaseButton, Switch } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { isMonth } from "../domain/resume";
import { easeOutCurve } from "./motion";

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

/** Whether a month field has something in it that is not a month. */
export const monthIsOff = (value: string) => value !== "" && !isMonth(value);

/** A switch, on or off; `disabled` leaves it on the page but takes no press. */
export function Toggle(props: { checked?: boolean; disabled?: boolean; onChange?: (checked: boolean) => void; accessibilityLabel: string; class?: string; testID?: string }) {
  return (
    <Switch
      class={props.class}
      checked={props.checked}
      disabled={props.disabled}
      onChange={(e) => props.onChange?.(e.checked)}
      accessibilityLabel={props.accessibilityLabel}
      trackClass="h-[18px] w-8 rounded-lg bg-secondary p-0.5 transition-colors duration-200 checked:bg-primary disabled:opacity-40"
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
            class="-m-[1.5px] size-[25px] items-center justify-center rounded-full border-[1.5px] border-transparent hover:border-muted-foreground active:scale-90"
            classList={{ "border-foreground": props.value === swatch().id, "hover:border-muted-foreground": props.value !== swatch().id }}
            style={{
              transitionProperty: "border-color, transform",
              transitionDuration: 120,
              transitionTimingFunction: easeOutCurve,
            }}
            onPress={() => props.onChange?.(swatch().id)}
            accessibilityLabel={`${props.accessibilityLabel} ${swatch().id}`}
            testID={`${props.testID}-${swatch().id}`}
          >
            <View
              class="size-[22px] rounded-full transition-transform duration-150"
              classList={{ "ring-2 ring-sidebar": props.value === swatch().id }}
              style={{
                backgroundColor: swatch().value,
                transform: props.value === swatch().id ? "scale(0.73)" : "scale(1)",
                transitionTimingFunction: easeOutCurve,
              }}
            />
          </BaseButton>
        )}
      </Each>
    </View>
  );
}
