import { Button as BaseButton, Input } from "nsh/base";
import type { InputProps } from "nsh/base";
import { Text, View, effect, keymap, signal } from "nsh";
import type { InputRef, JSX } from "nsh";
import { tx } from "../i18n";
import { Icon } from "./icon";
import type { IconName } from "./icon";
import { feedback } from "./motion";

export function EmptyState(props: { icon: IconName; title: string; body?: string; children?: JSX.Element; testID?: string }) {
  return (
    <View class="flex-col items-center gap-3 px-8 py-14 text-center" testID={props.testID}>
      <View class="size-12 items-center justify-center rounded-full bg-well">
        <Icon name={props.icon} size={22} class="tint-muted-control" />
      </View>
      <Text class="text-[15px] font-semibold text-foreground">{props.title}</Text>
      {props.body ? <Text class="max-w-[340px] text-[12.5px] leading-5 text-muted-foreground">{props.body}</Text> : null}
      {props.children ? <View class="flex-row items-center gap-2 pt-2">{props.children}</View> : null}
    </View>
  );
}

export function Spinner(props: { size?: number; label?: string; class?: string }) {
  return (
    <View class={`flex-row items-center justify-center gap-2 ${props.class ?? ""}`} accessibilityLabel={props.label} testID="spinner">
      <Icon name="loader-circle" size={props.size ?? 14} class="tint-muted-control animate-spin" />
      {props.label ? <Text class="text-xs text-muted-foreground">{props.label}</Text> : null}
    </View>
  );
}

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
  onSubmit?: () => void;
  width?: number;
  autoFocus?: boolean;
  testID?: string;
}

export function SearchField(props: SearchFieldProps) {
  let input: InputRef | undefined;
  const focused = signal(false);
  const composing = signal(false);
  const clear = () => {
    props.onChange("");
    input?.focus();
  };
  effect(() => {
    if (!focused() || composing() || !props.value) return;
    return keymap.bind({ escape: clear }, { when: "always", overFocused: true });
  });
  return (
    <View class={`h-7 min-w-0 flex-row items-center gap-2 rounded-full border border-transparent bg-well pl-2.5 pr-1 focus-within:border-muted-control ${props.width ? "" : "flex-1"}`} style={props.width ? { width: props.width } : undefined} testID={props.testID}>
      <Icon name="search" size={13} class="tint-muted-control" />
      <TextField
        ref={(node) => (input = node)}
        value={props.value}
        onChange={(e) => props.onChange(e.value)}
        onFocus={() => focused.set(true)}
        onBlur={() => focused.set(false)}
        onCompositionChange={(event) => composing.set(event.composing)}
        placeholder={props.placeholder}
        onSubmit={props.onSubmit}
        autoFocus={props.autoFocus}
        accessibilityLabel={props.placeholder}
        testID={props.testID ? `${props.testID}-input` : undefined}
      />
      {props.value ? (
        <BaseButton
          class={`flex-row items-center justify-center rounded-full p-1 ${feedback} hover:bg-accent`}
          onPress={clear}
          accessibilityLabel={tx("common.clear")}
          testID={props.testID ? `${props.testID}-clear` : undefined}
        >
          <Icon name="x" size={12} class="tint-muted-control" />
        </BaseButton>
      ) : null}
    </View>
  );
}

export interface TextFieldProps extends Omit<InputProps, "class" | "children" | "style"> {
  class?: string;
}

export function TextField(props: TextFieldProps) {
  return (
    <Input
      ref={props.ref}
      class={`min-w-0 flex-1 text-xs text-foreground placeholder:text-faint-foreground ${props.class ?? ""}`}
      value={props.value}
      defaultValue={props.defaultValue}
      placeholder={props.placeholder}
      onChange={props.onChange}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
      onSubmit={props.onSubmit}
      onKeyDown={props.onKeyDown}
      onCompositionChange={props.onCompositionChange}
      autoFocus={props.autoFocus}
      selectTextOnFocus={props.selectTextOnFocus}
      submitBehavior={props.submitBehavior}
      accessibilityLabel={props.accessibilityLabel}
      testID={props.testID}
    />
  );
}
