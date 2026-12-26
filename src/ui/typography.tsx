import { Text } from "nsh";
import type { JSX } from "nsh";

export interface TextPresetProps {
  class?: string;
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

export const Heading = preset("text-[15px] font-semibold text-foreground");
