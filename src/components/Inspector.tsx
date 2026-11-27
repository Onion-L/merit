// The editor's right panel: the look of the resume's text, color and page.
import { Scroll, View } from "nsh";
import type { Accessor, StyleProp, ViewStyle } from "nsh";
import { columnCounts, pageDirections, themeColors } from "../data/editor";
import type { Settings } from "../data/editor";
import {
  ColorSwatches,
  FieldRow,
  SectionHeader,
  SegmentedControl,
  SelectField,
  StepperField,
} from "../ui";

export type Setting = keyof Settings;

/** The margins of the page, each with its own setting row. */
const margins: readonly { key: Setting; label: string }[] = [
  { key: "margin", label: "Top" },
  { key: "margin", label: "Bottom" },
  { key: "margin", label: "Left" },
  { key: "margin", label: "Right" },
];

const section = "h-8 px-3.5";
const row = "px-3.5";

export interface InspectorProps {
  settings: Accessor<Settings>;
  onChange: (key: Setting, value: string) => void;
  /** Layout for the page to set: the panel's width, whether it is shown. */
  style?: StyleProp<ViewStyle>;
  classList?: Record<string, boolean | null | undefined>;
  testID?: string;
}

export function Inspector(props: InspectorProps) {
  const s = props.settings;
  const set = (key: Setting) => (value: string) => props.onChange(key, value);
  return (
    <Scroll
      class="shrink-0 border-l border-border bg-sidebar"
      style={props.style}
      classList={props.classList}
      contentClass="pb-3"
      testID={props.testID}
    >
      <SectionHeader size="sm" title="Text" class={section} testID="section-text" />
      <FieldRow label="Font" height={30} class={row} testID="row-font">
        <SelectField value={s().font} accessibilityLabel="字体" testID="setting-font" />
      </FieldRow>
      <FieldRow label="Size" height={30} class={row} testID="row-size">
        <StepperField value={s().size} accessibilityLabel="字号" testID="setting-size" />
      </FieldRow>

      <SectionHeader size="sm" title="Theme Color" class={section} testID="section-color" />
      <View class="px-3.5 pb-2.5 pt-1">
        <ColorSwatches
          swatches={themeColors}
          value={s().color}
          onChange={set("color")}
          accessibilityLabel="主题颜色"
          testID="theme-color"
        />
      </View>

      <SectionHeader size="sm" title="Page" class={section} testID="section-page" />
      <FieldRow label="Paper" height={30} class={row} testID="row-paper">
        <SelectField value={s().paper} accessibilityLabel="纸张" testID="setting-paper" />
      </FieldRow>
      <FieldRow label="Direction" height={30} class={row} testID="row-direction">
        <SegmentedControl
          size="sm"
          items={pageDirections}
          value={s().direction}
          onChange={set("direction")}
          accessibilityLabel="方向"
          testID="setting-direction"
        />
      </FieldRow>

      <SectionHeader size="sm" title="Margins" class={section} testID="section-margins" />
      <Each of={margins} key={(margin) => margin.label}>
        {(margin) => (
          <FieldRow label={margin().label} height={30} class={row} testID={`row-margin-${margin().label.toLowerCase()}`}>
            <StepperField value={s().margin} accessibilityLabel={`${margin().label} margin`} />
          </FieldRow>
        )}
      </Each>

      <SectionHeader size="sm" title="Columns" class={section} testID="section-columns" />
      <FieldRow label="Columns" height={30} class={row} testID="row-columns">
        <SegmentedControl
          size="sm"
          items={columnCounts}
          value={s().columns}
          onChange={set("columns")}
          accessibilityLabel="分栏"
          testID="setting-columns"
        />
      </FieldRow>
    </Scroll>
  );
}
