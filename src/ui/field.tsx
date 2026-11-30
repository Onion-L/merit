// Controls of the app's panels, and the rows that name them. Each wraps the
// `nsh/base` element that owns its behavior (press, keyboard, focus, the
// popup of a select); the look is the app's, from tokens.
import { Button as BaseButton, Input, Select, Switch } from "nsh/base";
import type { InputProps } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { isMonth } from "../domain/resume";
import { Icon } from "./icon";
import { feedback } from "./motion";
import { TextField } from "./misc";
import type { TextFieldProps } from "./misc";

export type { TextFieldProps };
export { TextField };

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
  disabled?: boolean;
}

const popup = "rounded-lg border border-border bg-surface p-1 shadow-menu transition-all duration-150";
const popupStart = "scale-95 opacity-0";
const item = "h-7 flex-row items-center rounded-md px-2 text-xs text-foreground focus:bg-accent active:bg-accent/70 disabled:opacity-40";

/** A field that holds one of a few values. Its list opens under it, as wide as it. */
export function SelectField(props: {
  value: string;
  items: readonly Option[];
  onChange: (value: string) => void;
  /** What screen readers call the choice. */
  accessibilityLabel: string;
  /** Something before the label in the field, such as the font's own name set in itself. */
  leading?: JSX.Element;
  invalid?: boolean;
  class?: string;
  testID?: string;
}) {
  const title = props.items.find((item) => item.value === props.value)?.label ?? props.value;
  return (
    <Select
      items={props.items.map((item) => ({ value: item.value, title: item.label, disabled: item.disabled ?? false }))}
      value={props.value}
      onChange={(e) => props.onChange(e.value ?? "")}
      accessibilityLabel={props.accessibilityLabel}
      placement="bottom"
      align="start"
      offset={4}
      cover={false}
      popupClass={popup}
      popupStartingClass={popupStart}
      popupEndingClass={popupStart}
      itemClass={item}
      testID={props.testID}
      trigger={
        <View class={`h-7 flex-1 flex-row items-center gap-2 rounded-[7px] border bg-surface pl-2 pr-1.5 transition-colors duration-150 ${controlBorder(props.invalid)}`} testID={props.testID ? `${props.testID}-trigger` : undefined}>
          {props.leading}
          <Text class="flex-1 truncate text-xs text-foreground">{title}</Text>
          <Icon name="chevrons-up-down" size={11} class="tint-muted-foreground" />
        </View>
      }
    />
  );
}

/** A number the user steps through, between `min` and `max`. */
export function NumberField(props: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  /** How many decimals the number shows (0). */
  digits?: number;
  /** A unit after the number, such as `pt`. */
  suffix?: string;
  accessibilityLabel: string;
  testID?: string;
}) {
  const atMin = props.value <= props.min + 1e-9;
  const atMax = props.value >= props.max - 1e-9;
  const step = (direction: -1 | 1) => () => props.onChange(Math.min(props.max, Math.max(props.min, Math.round((props.value + direction * props.step) * 100) / 100)));
  const arrow = "flex-row items-center justify-center rounded-md p-1.5 transition duration-100 hover:bg-accent active:scale-90 disabled:opacity-30";
  return (
    <View class="h-7 flex-1 flex-row items-center justify-between rounded-[7px] border border-input bg-surface pl-0.5 pr-0.5" accessibilityLabel={props.accessibilityLabel} testID={props.testID}>
      <BaseButton class={arrow} onPress={step(-1)} disabled={atMin} accessibilityLabel={`${props.accessibilityLabel} −`} testID={props.testID ? `${props.testID}-down` : undefined}>
        <Icon name="minus" size={13} class="tint-muted-foreground" />
      </BaseButton>
      <Text class="text-xs tabular-nums text-foreground" testID={props.testID ? `${props.testID}-value` : undefined}>
        {props.value.toFixed(props.digits ?? 0)}
        {props.suffix ?? ""}
      </Text>
      <BaseButton class={arrow} onPress={step(1)} disabled={atMax} accessibilityLabel={`${props.accessibilityLabel} +`} testID={props.testID ? `${props.testID}-up` : undefined}>
        <Icon name="plus" size={13} class="tint-muted-foreground" />
      </BaseButton>
    </View>
  );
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

/** A month as the fields take it, `2024-06`: typed digits fall into place around the dash. */
export function MonthField(props: Omit<TextFieldProps, "value" | "onChange" | "class"> & { value: string; onChange: (value: string) => void; invalid?: boolean; disabled?: boolean; class?: string }) {
  return (
    <TextField
      {...props}
      class={`placeholder:text-faint-foreground ${props.invalid ? "text-destructive" : ""} ${props.class ?? ""}`}
      value={props.value}
      onChange={(e) => {
        // Only digits and the one dash, in the order the format has them.
        const digits = e.value.replace(/[^\d]/g, "").slice(0, 6);
        props.onChange(digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits);
      }}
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
