// The inspector: how the resume looks. The template it is set in, the style
// the user sets for the whole of it (type, size, accent, spacing), and the
// room around the page. Every change shows on the page at once.
import { Button as BaseButton, Collapsible, Select } from "nsh/base";
import { Scroll, Text, View, effect, signal } from "nsh";
import type { Accessor, JSX } from "nsh";
import { PT_PER_MM, defaultStyle, densityIds, densityOf, densityPresets, fonts, hasDensityPreset, styleLimits, templateIds, templateDefaults } from "../domain/resume";
import type { Density, TemplateId } from "../domain/resume";
import { tx, templateName } from "../i18n";
import { sampleIn } from "../domain/sample";
import { A4 } from "../layout/document";
import { Sheet } from "../layout/render";
import { laidOut } from "../layout/use";
import { ColorSwatches, Icon, SegmentedControl, TextField, Toggle } from "../ui";
import type { Option } from "../ui/field";
import type { Choice } from "../ui/tabs";
import { easeOutCurve, motion, popupMotion } from "../ui/motion";
import type editWith from "./edit";
import type { EditorState } from "./state";

type Edit = ReturnType<typeof editWith>;

/** The accents a resume can be set in with a click. */
const accents = [
  { id: "ink", value: "#1F1F1F" },
  { id: "graphite", value: "#4B5563" },
  { id: "slate", value: "#334155" },
  { id: "blue", value: "#2563EB" },
  { id: "indigo", value: "#4F46E5" },
  { id: "violet", value: "#7C3AED" },
  { id: "teal", value: "#0F766E" },
  { id: "green", value: "#2F5D50" },
  { id: "orange", value: "#C2410C" },
  { id: "rose", value: "#BE123C" },
  { id: "plum", value: "#86198F" },
  { id: "brown", value: "#78350F" },
  { id: "navy", value: "#1E3A8A" },
  { id: "steel", value: "#0369A1" },
];

/** The raised card a group's settings sit in. */
function Card(props: { children?: JSX.Element; testID?: string }) {
  return <View class="flex-col overflow-hidden rounded-xl bg-well" testID={props.testID}>{props.children}</View>;
}

/** A group of settings under its name. */
function Group(props: { title: string; children?: JSX.Element; testID?: string }) {
  const open = signal(true);
  return (
    <Collapsible open={open()} reveal revealSpring={motion.fold} class="flex-col gap-1 pb-2" content={props.children} testID={props.testID}>
      <BaseButton class="h-9 flex-row items-center gap-1.5 rounded-md px-1 transition duration-100 hover:bg-accent" onPress={() => open.set(!open())} accessibilityLabel={props.title} testID={`${props.testID}-toggle`}>
        <Icon name="chevron-down" size={12} class={`tint-muted-foreground transition-transform duration-200 ${open() ? "" : "-rotate-90"}`} />
        <Text class="text-[13px] font-medium text-foreground">{props.title}</Text>
      </BaseButton>
    </Collapsible>
  );
}

/** The templates, each as a small page; the one in use is ringed. */
function Templates(props: { current: Accessor<TemplateId>; onChoose: (template: TemplateId) => void }) {
  return (
    <View class="grid w-full grid-cols-3 gap-x-2 gap-y-3" testID="template-picker">
      <Each of={templateIds} key={(template) => template}>
        {(template) => <TemplateOption template={template()} current={props.current()} onChoose={props.onChoose} />}
      </Each>
    </View>
  );
}

function TemplateOption(props: { template: TemplateId; current: TemplateId; onChoose: (template: TemplateId) => void }) {
  const sample = signal(sampleIn(props.template));
  const pages = laidOut(sample);
  const selected = () => props.current === props.template;
  return (
    <BaseButton
      class="flex-1 flex-col items-stretch gap-2 rounded-lg transition-transform duration-[150ms] active:scale-[0.97]"
      style={{ transitionTimingFunction: easeOutCurve }}
      onPress={() => props.onChoose(props.template)}
      accessibilityLabel={templateName(props.template)}
      selected={selected()}
      testID={`template-option-${props.template}`}
    >
      <View
        class={`w-full items-center overflow-hidden rounded-lg border-2 bg-paper transition-colors duration-150 ${selected() ? "border-info" : "border-transparent hover:border-card-border"}`}
        style={{ height: (A4.height * 62) / A4.width }}
      >
        <Sheet page={pages().document.pages[0]} scale={62 / A4.width} />
      </View>
      <Text class={`truncate text-center text-[13px] leading-4 ${selected() ? "font-medium text-foreground" : "text-muted-foreground"}`}>{templateName(props.template)}</Text>
    </BaseButton>
  );
}

/** One number of the style, typed on the row's right and clamped to its limits. */
function NumberRow(props: {
  label: string;
  value: Accessor<number>;
  limits: { min: number; max: number };
  /** The unit after the number ("pt", "mm"); none when the number is bare. */
  unit?: string;
  /** The points one shown unit stands for, when the number is typed in another unit than points. */
  scale?: number;
  /** The decimals the shown value keeps, when it is shown in another unit. */
  digits?: number;
  /** A line under the row, when another follows it in the card. */
  divider?: boolean;
  onChange: (value: number) => void;
  testID: string;
}) {
  const text = signal("");
  const editing = signal(false);
  let written = props.value();
  const shown = () => (props.scale ? (props.value() / props.scale).toFixed(props.digits ?? 1) : String(props.value()));
  // The text follows the resume while it is not being written, and when something outside this row (a density, reset, or undo) moves the number.
  effect(() => {
    const current = props.value();
    if (!editing() || current !== written) {
      written = current;
      text.set(shown());
    }
  });
  const change = (raw: string) => {
    text.set(raw);
    const parsed = Number.parseFloat(raw.replace(",", "."));
    if (!Number.isFinite(parsed)) return;
    const points = Number((Math.min(props.limits.max, Math.max(props.limits.min, props.scale ? parsed * props.scale : parsed))).toFixed(2));
    written = points;
    props.onChange(points);
  };
  return (
    <View class={`h-11 flex-row items-center gap-3 px-3 ${props.divider ? "border-b border-card-border" : ""}`} testID={`row-${props.testID}`}>
      <Text class="shrink-0 text-[13px] text-foreground">{props.label}</Text>
      <TextField
        value={text()}
        onChange={(e) => change(e.value)}
        onFocus={() => editing.set(true)}
        onBlur={() => editing.set(false)}
        accessibilityLabel={props.label}
        testID={props.testID}
        class="text-right text-[13px] text-muted-foreground"
      />
      <If when={props.unit !== undefined}>
        <Text class="shrink-0 text-[13px] text-muted-foreground">{props.unit}</Text>
      </If>
    </View>
  );
}

/** The settings of the resume's look. */
function Style(props: { state: EditorState; edit: Edit }) {
  const style = () => props.state.resume().style;
  const fontItems: Option[] = fonts.map((font) => ({ value: font.id, label: font.family.split(",")[0].replace(/['"]/g, "") }));
  const fontLabel = () => fontItems.find((font) => font.value === style().font)?.label ?? style().font;
  const fontFamily = () => fonts.find((font) => font.id === style().font)?.family;
  const size = styleLimits.fontSize;
  const gap = styleLimits.sectionGap;
  const margins = styleLimits.margin;
  // Asked for when drawn: the words are those of the language shown then.
  const densityItems = (): Choice[] => densityIds.map((density) => ({ id: density, label: tx(`inspector.density.${density}`) }));
  /** The resume set in a density: its four numbers at once, in one step of the history. Nothing is written when every number already matches it. */
  const chooseDensity = (density: Density) => {
    if (!hasDensityPreset(style(), density)) props.edit.style(densityPresets[density]);
  };
  // The accent as the user may write it.
  const hex = signal(style().accent);
  const hexTouched = signal(false);
  /** Whether the typed accent is a color. */
  const hexReady = () => /^#[0-9a-fA-F]{6}$/.test(hex());
  // The accent follows the swatches and the page; the typed value follows it too, until the user types.
  effect(() => {
    if (!hexTouched()) hex.set(style().accent);
  });
  // The template's own font, and the numbers every resume starts with; the accent is the accent card's.
  const reset = () => props.edit.style({ ...defaultStyle, font: templateDefaults[props.state.resume().template].font }, "resetStyle");
  // Whether the head keeps a photo at all: without one there is nothing for the switch to draw.
  const hasPhoto = () => props.state.resume().basics.avatar !== null;
  return (
    <View class="flex-col gap-3" testID="style-settings">
      <Card>
        <View class="h-11 flex-row items-center gap-3 border-b border-card-border px-3" testID="row-avatar">
          <Text class="shrink-0 text-[13px] text-foreground">{tx("field.showAvatar")}</Text>
          <View class="min-w-0 flex-1" />
          <Toggle checked={props.state.resume().basics.showAvatar} disabled={!hasPhoto()} onChange={(show) => props.edit.showAvatar(show)} accessibilityLabel={tx("field.showAvatar")} testID="setting-avatar" />
        </View>
        <View class="h-11 flex-row items-center gap-3 border-b border-card-border px-3" testID="row-density">
          <Text class="shrink-0 text-[13px] text-foreground">{tx("inspector.density")}</Text>
          <SegmentedControl size="sm" items={densityItems()} value={densityOf(style()) ?? ""} onChange={(id) => chooseDensity(id as Density)} accessibilityLabel={tx("inspector.density")} testID="setting-density" />
        </View>
        <View class="h-11 flex-row items-center border-b border-card-border px-3" testID="row-font">
          <Text class="shrink-0 text-[13px] text-foreground">{tx("inspector.font")}</Text>
          <Select
            items={fontItems.map((font) => ({ value: font.value, title: font.label, disabled: false }))}
            value={style().font}
            onChange={(e) => props.edit.style({ font: e.value ?? "" })}
            accessibilityLabel={tx("inspector.font")}
            placement="bottom"
            align="end"
            offset={4}
            cover={false}
            popupClass="rounded-lg border border-border bg-surface p-1 shadow-menu"
            {...popupMotion("end")}
            itemClass="h-7 flex-row items-center rounded-md px-2 text-xs text-foreground focus:bg-accent active:bg-accent/70"
            trigger={
              <View class="h-11 flex-1 flex-row items-center justify-end" testID="setting-font">
                <Text class="truncate text-[13px] text-muted-foreground">{fontLabel()}</Text>
              </View>
            }
          />
        </View>
        <NumberRow
          label={tx("inspector.fontSize")}
          value={() => style().fontSize}
          limits={size}
          unit="pt"
          divider
          onChange={(value) => props.edit.style({ fontSize: value }, "fontSize")}
          testID="setting-size"
        />
        <NumberRow
          label={tx("inspector.lineHeight")}
          value={() => style().lineHeight}
          limits={styleLimits.lineHeight}
          divider
          onChange={(value) => props.edit.style({ lineHeight: value }, "lineHeight")}
          testID="setting-leading"
        />
        <NumberRow
          label={tx("inspector.sectionGap")}
          value={() => style().sectionGap}
          limits={gap}
          unit="pt"
          divider
          onChange={(value) => props.edit.style({ sectionGap: value }, "sectionGap")}
          testID="setting-gap"
        />
        <NumberRow
          label={tx("inspector.margins")}
          value={() => style().margin}
          limits={margins}
          unit="mm"
          scale={PT_PER_MM}
          divider
          onChange={(value) => props.edit.style({ margin: value }, "margin")}
          testID="setting-margins"
        />
        <BaseButton class="h-11 flex-row items-center gap-2 px-3 transition duration-100 hover:bg-secondary active:bg-accent" onPress={reset} accessibilityLabel={tx("inspector.reset")} testID="style-reset">
          <Icon name="undo-2" size={14} class="tint-info" />
          <Text class="text-[13px] text-info">{tx("inspector.reset")}</Text>
        </BaseButton>
      </Card>
      <Card testID="accent-card">
        <View class="h-11 flex-row items-center gap-2 border-b border-card-border pl-3 pr-2">
          <Text class="shrink-0 text-[13px] text-foreground">{tx("inspector.accentColor")}</Text>
          <View class="min-w-0 flex-1" />
          <View class="size-4 shrink-0 rounded-full border border-input" style={{ backgroundColor: hexReady() ? hex() : "transparent" }} />
          <TextField
            value={hex()}
            onChange={(e) => {
              hexTouched.set(true);
              hex.set(e.value.trim());
            }}
            onSubmit={() => hexReady() && props.edit.style({ accent: hex().toUpperCase() })}
            accessibilityLabel={tx("inspector.customColor")}
            testID="setting-accent-hex"
            class="w-[84px] shrink-0 text-right text-[13px] uppercase text-muted-foreground"
          />
          <If when={hexReady() && hex().toUpperCase() !== style().accent.toUpperCase()}>
            <BaseButton class="shrink-0 rounded-md px-1.5 py-1 transition duration-100 hover:bg-secondary active:scale-95" onPress={() => props.edit.style({ accent: hex().toUpperCase() })} accessibilityLabel={tx("inspector.customColor")} testID="apply-accent">
              <Text class="text-[13px] text-info">{tx("common.ok")}</Text>
            </BaseButton>
          </If>
        </View>
        <View class="px-3 py-3">
          <ColorSwatches swatches={accents} value={accents.find((swatch) => swatch.value.toLowerCase() === style().accent.toLowerCase())?.id ?? ""} onChange={(id) => props.edit.style({ accent: accents.find((swatch) => swatch.id === id)?.value ?? style().accent })} accessibilityLabel={tx("inspector.accentColor")} testID="setting-accent" />
        </View>
      </Card>
      <Card testID="preview-card">
        <View class="h-11 flex-row items-center gap-2 border-b border-card-border px-3">
          <Text class="shrink-0 text-[13px] text-foreground">{tx("editor.preview")}</Text>
          <View class="min-w-0 flex-1" />
          <Text class="shrink-0 text-[11px] uppercase tracking-wide text-faint-foreground tabular-nums">{`${fontLabel()} ${style().fontSize} / ${style().lineHeight}`}</Text>
        </View>
        <View class="px-3 py-3">
          <Text class="text-foreground" style={{ fontFamily: fontFamily(), fontSize: style().fontSize, lineHeight: style().lineHeight }} testID="type-sample">
            {tx("inspector.typeSample")}
          </Text>
        </View>
      </Card>
      <Text class="px-1 text-[11px] leading-4 text-muted-foreground">{tx("inspector.hint")}</Text>
    </View>
  );
}

export function Inspector(props: { state: EditorState; edit: Edit }) {
  return (
    <View class="min-h-0 flex-1 flex-col border-l border-border bg-sidebar" testID="inspector">
      <Scroll class="flex-1" contentClass="flex-col gap-3 px-3 pb-6 pt-2" testID="inspector-scroll">
        <Group title={tx("inspector.template")} testID="group-template">
          <Templates current={() => props.state.resume().template} onChoose={(chosen) => props.edit.template(chosen)} />
        </Group>
        <Group title={tx("inspector.style")} testID="group-style">
          <Style state={props.state} edit={props.edit} />
        </Group>
      </Scroll>
    </View>
  );
}
