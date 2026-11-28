// The small pieces every screen uses: what to say when there is nothing
// yet, that something is on its way, a key cap, a count, and a field to
// search by.
import { Button as BaseButton, Input } from "nsh/base";
import type { InputProps } from "nsh/base";
import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { tx } from "../i18n";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback } from "./motion";

/** A place with nothing in it yet: what it is for, and how to start. */
export function EmptyState(props: { icon: IconName; title: string; body?: string; children?: JSX.Element; testID?: string }) {
  return (
    <View class="flex-col items-center gap-3 px-8 py-14 text-center" testID={props.testID}>
      <View class="size-12 items-center justify-center rounded-full bg-well">
        <Icon name={props.icon} size={22} class="tint-muted-foreground" />
      </View>
      <Text class="text-[15px] font-semibold text-foreground">{props.title}</Text>
      {props.body ? <Text class="max-w-[340px] text-[12.5px] leading-5 text-muted-foreground">{props.body}</Text> : null}
      {props.children ? <View class="flex-row items-center gap-2 pt-2">{props.children}</View> : null}
    </View>
  );
}

/** That something is on its way and will take a moment. The turning carries meaning, so it turns even under reduced motion. */
export function Spinner(props: { size?: number; label?: string; class?: string }) {
  return (
    <View class={`flex-row items-center justify-center gap-2 ${props.class ?? ""}`} accessibilityLabel={props.label} testID="spinner">
      <Icon name="loader-circle" size={props.size ?? 14} class="tint-muted-foreground motion-reduce:animate-none animate-spin" />
      {props.label ? <Text class="text-xs text-muted-foreground">{props.label}</Text> : null}
    </View>
  );
}

/** A key the user presses, as the keyboard writes it. */
export function Kbd(props: { children?: JSX.Element }) {
  return (
    <Text class="rounded border border-border bg-well px-1.5 py-0.5 font-sans text-[10.5px] font-medium leading-3.5 text-muted-foreground">
      {props.children}
    </Text>
  );
}

/** How many of something: a record's count beside its section's name. */
export function Count(props: { n: number }) {
  return (
    <Text class="min-w-4 rounded-full bg-well px-1.5 text-center text-[10.5px] font-medium leading-4 text-muted-foreground">
      {props.n}
    </Text>
  );
}

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Asked when the user presses Return. */
  onSubmit?: () => void;
  /** The field's width in points; without it the field takes the room there is. */
  width?: number;
  autoFocus?: boolean;
  testID?: string;
}

/** A field to search by, with a way to clear it. */
export function SearchField(props: SearchFieldProps) {
  const input: TextFieldProps = {
    value: props.value,
    onChange: (e) => props.onChange(e.value),
    placeholder: props.placeholder,
    onSubmit: props.onSubmit,
    autoFocus: props.autoFocus,
    accessibilityLabel: props.placeholder,
    testID: props.testID ? `${props.testID}-input` : undefined,
  };
  return (
    <View class="h-7 flex-row items-center gap-2 rounded-full border border-transparent bg-well pl-2.5 pr-1 focus-within:border-input" style={props.width ? { width: props.width } : undefined} testID={props.testID}>
      <Icon name="search" size={13} class="tint-muted-foreground" />
      <TextField {...input} />
      {props.value ? (
        <BaseButton
          class={`flex-row items-center justify-center rounded-full p-1 ${feedback} hover:bg-accent`}
          onPress={() => props.onChange("")}
          accessibilityLabel={tx("common.clear")}
          testID={props.testID ? `${props.testID}-clear` : undefined}
        >
          <Icon name="x" size={12} class="tint-muted-foreground" />
        </BaseButton>
      ) : null}
    </View>
  );
}

/** A one-line text field without a box of its own. */
export interface TextFieldProps extends Omit<InputProps, "class" | "children" | "style"> {
  class?: string;
}

export function TextField(props: TextFieldProps) {
  return (
    <Input
      ref={props.ref}
      class={`min-w-0 flex-1 text-xs text-foreground placeholder:text-muted-foreground ${props.class ?? ""}`}
      value={props.value}
      defaultValue={props.defaultValue}
      placeholder={props.placeholder}
      onChange={props.onChange}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
      onSubmit={props.onSubmit}
      onKeyDown={props.onKeyDown}
      autoFocus={props.autoFocus}
      selectTextOnFocus={props.selectTextOnFocus}
      submitBehavior={props.submitBehavior}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    />
  );
}
