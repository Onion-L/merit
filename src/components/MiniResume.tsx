// A resume as a small page: its head and its three sections as lines.
import { Text, View } from "nsh";
import type { ResumeSample } from "../data/library";

const sections = ["EDUCATION", "EXPERIENCE", "SKILLS"];

/** The page a card shows, 150 × 200 points. */
export function MiniResume(props: { sample: ResumeSample; testID?: string }) {
  return (
    <View
      class="w-[150px] flex-col gap-[7px] rounded-[5px] bg-sheet px-[15px] py-4 shadow-card"
      style={{ height: 200 }}
      testID={props.testID}
    >
      <Text class="text-[11px] leading-[13px] font-semibold text-sheet-ink">{props.sample.name}</Text>
      <Text class="text-[6.5px] leading-2" style={{ color: props.sample.accent }}>
        {props.sample.role}
      </Text>
      <View class="h-px w-full bg-sheet-rule" />
      <Each of={sections}>
        {(section) => (
          <View class="flex-col gap-[7px]">
            <Text class="text-[5.5px] leading-2 font-semibold tracking-[0.8px] text-sheet-muted">{section()}</Text>
            <View class="h-[3px] w-full rounded-full bg-sheet-line" />
            <View class="h-[3px] w-[92px] rounded-full bg-sheet-line" />
          </View>
        )}
      </Each>
    </View>
  );
}
