import { Button as BaseButton, Switch } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { isMonth } from "../domain/resume";
import { easeOutCurve } from "./motion";

const control = "flex-1 flex-row items-center rounded-[7px] border bg-surface";
const controlBorder = (invalid?: boolean) => (invalid ? "border-destructive" : "border-input focus-within:border-muted-foreground");

export function FieldRow(props: { label: string; height?: number; class?: string; children?: JSX.Element; testID?: string }) {
  return (
    <View class={`flex-row items-center gap-2 ${props.class ?? ""}`} style={{ height: props.height }} testID={props.testID}>
      <Text class="shrink-0 text-xs text-muted-foreground">{props.label}</Text>
      {props.children}
    </View>
  );
}

export function FieldControl(props: {
  height?: number;
  trailing?: JSX.Element;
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

export interface Option {
  value: string;
  label: string;
}

export const monthIsOff = (value: string) => value !== "" && !isMonth(value);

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
  value: string;
}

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
