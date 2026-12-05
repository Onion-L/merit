// The app's text styles: a preset for a typographic role, so that it reads
// the same on every screen. A caller's `class` adds layout and can override
// a token color (it comes after the preset's classes).
import { Text } from "nsh";
import type { JSX } from "nsh";

export interface TextPresetProps {
  class?: string;
  /** Cuts the text after its first line, with an ellipsis. */
  truncate?: boolean;
  children?: JSX.Element;
  testID?: string;
}

function preset(base: string) {
  return (props: TextPresetProps) => (
    <Text class={`${base} ${props.truncate ? "truncate" : ""} ${props.class ?? ""}`} testID={props.testID}>
      {props.children}
    </Text>
  );
}

/** A screen's own heading ("简历", "模板"). */
export const Heading = preset("text-[15px] font-semibold text-foreground");
