// The inspector: how the resume looks. The template it is set in, the style
// the user sets for the whole of it (type, size, accent, spacing), and the
// room around the page. Every change shows on the page at once.
import { Button as BaseButton, Collapsible } from "nsh/base";
import { Scroll, Text, View, effect, signal } from "nsh";
import type { Accessor, JSX } from "nsh";
import { fonts, styleLimits, templateIds } from "../domain/resume";
import type { TemplateId } from "../domain/resume";
import { tx, templateName } from "../i18n";
import { createSampleResume } from "../domain/sample";
import { A4 } from "../layout/document";
import { Sheet } from "../layout/render";
import { laidOut } from "../layout/use";
import { FieldRow, NumberField, SegmentedControl, SelectField } from "../ui";
import { ColorSwatches, TextField } from "../ui";
import type { Option } from "../ui/field";
import type { Choice } from "../ui/tabs";
import { Icon } from "../ui";
import { motion } from "../ui/motion";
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

/** A group of settings under its name. */
function Group(props: { title: string; children?: JSX.Element; testID?: string }) {
  const open = signal(true);
  return (
    <Collapsible open={open()} reveal revealSpring={motion.spring} class="flex-col gap-0.5 border-b border-border pb-3 last:border-b-0" content={props.children} testID={props.testID}>
      <BaseButton class="h-8 flex-row items-center gap-1.5 rounded-md px-1 transition duration-100 hover:bg-accent" onPress={() => open.set(!open())} accessibilityLabel={props.title} testID={`${props.testID}-toggle`}>
        <Icon name="chevron-down" size={12} class={`tint-muted-foreground transition-transform duration-200 ${open() ? "" : "-rotate-90"}`} />
        <Text class="text-xs font-semibold text-foreground">{props.title}</Text>
      </BaseButton>
    </Collapsible>
  );
}

/** The sample resume in a template, as a new resume in it looks once written. */
const sampleIn = (template: TemplateId) => {
  const sample = createSampleResume();
  return { ...sample, template, style: { ...sample.style, accent: template === "classic" ? sample.style.accent : sample.style.accent } };
};

/** The templates, each as a small page; the one in use is ringed. */
function Templates(props: { current: Accessor<TemplateId>; onChoose: (template: TemplateId) => void }) {
  return (
    <View class="flex-row gap-2 px-1 pt-1" testID="template-picker">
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
      class={`flex-1 flex-col items-stretch gap-1.5 rounded-lg p-1.5 transition duration-150 hover:bg-accent active:scale-[0.98] ${selected() ? "bg-accent" : ""}`}
      onPress={() => props.onChoose(props.template)}
      accessibilityLabel={templateName(props.template)}
      selected={selected()}
      testID={`template-option-${props.template}`}
    >
      <View class={`w-full items-center overflow-hidden rounded-md border-2 transition-colors duration-150 ${selected() ? "border-primary" : "border-transparent"}`} style={{ height: (A4.height * 62) / A4.width }}>
        <Sheet page={pages().document.pages[0]} scale={62 / A4.width} />
      </View>
      <Text class={`truncate text-center text-[10.5px] leading-3.5 ${selected() ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
        {templateName(props.template)}
      </Text>
    </BaseButton>
  );
}

/** The settings of the resume's look. */
function Style(props: { state: EditorState; edit: Edit }) {
  const style = () => props.state.resume().style;
  const fontItems: Option[] = fonts.map((font) => ({ value: font.id, label: font.family.split(",")[0].replace(/['"]/g, "") }));
  const fontLabel = () => fonts.find((font) => font.id === style().font);
  const size = styleLimits.fontSize;
  const gap = styleLimits.sectionGap;
  const leading: Choice[] = [
    { id: "compact", label: tx("inspector.compact") },
    { id: "normal", label: tx("inspector.normal") },
    { id: "loose", label: tx("inspector.loose") },
  ];
  const leadingOf = { compact: 1.2, normal: 1.4, loose: 1.7 } as const;
  const leadingNow = () => (Object.keys(leadingOf) as (keyof typeof leadingOf)[]).find((key) => Math.abs(leadingOf[key] - style().lineHeight) < 0.001) ?? "normal";
  const margins: Choice[] = [
    { id: "narrow", label: tx("inspector.narrow") },
    { id: "normal", label: tx("inspector.normal") },
    { id: "wide", label: tx("inspector.wide") },
  ];
  const marginOf = { narrow: 36, normal: 48, wide: 64 } as const;
  const marginNow = () => (Object.keys(marginOf) as (keyof typeof marginOf)[]).find((key) => marginOf[key] === style().margin) ?? "normal";
  // The accent as the user may write it.
  const hex = signal(style().accent);
  const hexTouched = signal(false);
  /** Whether the typed accent is a color. */
  const hexReady = () => /^#[0-9a-fA-F]{6}$/.test(hex());
  // The accent follows the swatches and the page; the typed value follows it too, until the user types.
  effect(() => {
    if (!hexTouched()) hex.set(style().accent);
  });
  return (
    <View class="flex-col gap-2 px-1 pt-1" testID="style-settings">
      <FieldRow label={tx("inspector.font")} height={30} testID="row-font">
        <SelectField
          value={style().font}
          items={fontItems}
          onChange={(value) => props.edit.style({ font: value })}
          accessibilityLabel={tx("inspector.font")}
          leading={<Text class="text-xs text-muted-foreground" style={{ fontFamily: fontLabel()?.family, width: 16 }}>A</Text>}
          testID="setting-font"
        />
      </FieldRow>
      <FieldRow label={tx("inspector.fontSize")} height={30} testID="row-size">
        <NumberField value={style().fontSize} min={size.min} max={size.max} step={size.step} digits={1} suffix=" pt" onChange={(value) => props.edit.style({ fontSize: value }, "fontSize")} accessibilityLabel={tx("inspector.fontSize")} testID="setting-size" />
      </FieldRow>
      <View class="flex-col gap-1.5 pt-1">
        <Text class="text-xs text-muted-foreground">{tx("inspector.accentColor")}</Text>
        <ColorSwatches swatches={accents} value={accents.find((swatch) => swatch.value.toLowerCase() === style().accent.toLowerCase())?.id ?? ""} onChange={(id) => props.edit.style({ accent: accents.find((swatch) => swatch.id === id)?.value ?? style().accent })} accessibilityLabel={tx("inspector.accentColor")} testID="setting-accent" />
        <View class="flex-row items-center gap-2" testID="custom-accent">
          <View class="size-5 shrink-0 rounded-full border border-input" style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(hex()) ? hex() : "transparent" }} />
          <FieldRow label="" height={28} class="flex-1">
            <View class="h-7 flex-1 flex-row items-center rounded-[7px] border border-input bg-surface px-2 transition-colors duration-150 focus-within:border-muted-foreground">
              <TextField value={hex()} onChange={(e) => { hexTouched.set(true); hex.set(e.value.trim()); }} onSubmit={() => /^#[0-9a-fA-F]{6}$/.test(hex()) && props.edit.style({ accent: hex().toUpperCase() })} accessibilityLabel={tx("inspector.customColor")} class="text-xs uppercase" testID="setting-accent-hex" />
            </View>
          </FieldRow>
          <If when={hexReady() && hex().toUpperCase() !== style().accent.toUpperCase()}>
            <BaseButton class="rounded-(--radius) bg-secondary px-2 py-1 text-[11px] text-secondary-foreground transition duration-100 hover:bg-secondary/80 active:scale-95" onPress={() => props.edit.style({ accent: hex().toUpperCase() })} accessibilityLabel={tx("inspector.customColor")} testID="apply-accent">
              <Text>{tx("common.ok")}</Text>
            </BaseButton>
          </If>
        </View>
      </View>
      <FieldRow label={tx("inspector.lineHeight")} height={30} testID="row-leading">
        <SegmentedControl size="sm" items={leading} value={leadingNow()} onChange={(id) => props.edit.style({ lineHeight: leadingOf[id as keyof typeof leadingOf] })} accessibilityLabel={tx("inspector.lineHeight")} testID="setting-leading" />
      </FieldRow>
      <FieldRow label={tx("inspector.sectionGap")} height={30} testID="row-gap">
        <NumberField value={style().sectionGap} min={gap.min} max={gap.max} step={gap.step} suffix=" pt" onChange={(value) => props.edit.style({ sectionGap: value }, "sectionGap")} accessibilityLabel={tx("inspector.sectionGap")} testID="setting-gap" />
      </FieldRow>
      <FieldRow label={tx("inspector.margins")} height={30} testID="row-margins">
        <SegmentedControl size="sm" items={margins} value={marginNow()} onChange={(id) => props.edit.style({ margin: marginOf[id as keyof typeof marginOf] })} accessibilityLabel={tx("inspector.margins")} testID="setting-margins" />
      </FieldRow>
    </View>
  );
}

export function Inspector(props: { state: EditorState; edit: Edit }) {
  return (
    <View class="min-h-0 flex-1 flex-col border-l border-border bg-sidebar" testID="inspector">
      <Scroll class="flex-1" contentClass="flex-col gap-2 px-3 pb-6 pt-2" testID="inspector-scroll">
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
