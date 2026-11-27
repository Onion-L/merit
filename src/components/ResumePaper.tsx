// A resume on a sheet of paper: its head, then its sections.
import { Image, Text, View } from "nsh";
import type { JSX } from "nsh";
import type { Resume } from "../data/resume";
import { Icon } from "../ui";

/** The sheet, in points: a little taller than A4 at the design's scale. */
export const PAPER = { width: 740, height: 1046 } as const;

/** The space between the sheet's sections. */
const sectionGap = "gap-[9px]";

function Section(props: { title: string; children?: JSX.Element }) {
  return (
    <View class={`flex-col ${sectionGap}`}>
      <View class="flex-col gap-1.5 border-b-[1.5px] border-paper-foreground pb-[5px]">
        <Text class="text-sm font-bold leading-[17px] text-paper-foreground">{props.title}</Text>
      </View>
      {props.children}
    </View>
  );
}

/** A school or a job on one line: its name, what it was, and when. */
function Entry(props: { primary: string; emphasized?: boolean; secondary: string; dates: string }) {
  return (
    <View class="flex-row items-center gap-3">
      <Text class={`shrink-0 text-[13px] text-paper-heading ${props.emphasized ? "font-semibold" : "font-medium"}`}>
        {props.primary}
      </Text>
      <Text class="shrink-0 text-[12.5px] text-paper-muted">{props.secondary}</Text>
      <View class="flex-1" />
      <Text class="shrink-0 text-[12.5px] text-paper-muted">{props.dates}</Text>
    </View>
  );
}

/** A line of a list: a dot, then the text. A group's own line is set stronger and starts further left. */
function Bullet(props: { detail?: boolean; children?: JSX.Element }) {
  return (
    <View class={`flex-row items-start gap-[7px] ${props.detail ? "pl-4" : "pl-0.5"}`}>
      <View class={`mt-[7px] shrink-0 rounded-full ${props.detail ? "size-[3px] bg-paper-mark" : "size-1 bg-paper-foreground"}`} />
      {props.children}
    </View>
  );
}

/** The sheet of `resume`, at its full size; the page shows it inside a box and scales that. */
export function ResumePaper(props: { resume: Resume; testID?: string }) {
  const r = props.resume;
  return (
    <View
      class="flex-col gap-[18px] overflow-hidden border border-paper-border bg-paper px-10 py-[34px] shadow-paper"
      style={{ width: PAPER.width, height: PAPER.height }}
      testID={props.testID}
    >
      <View class="flex-row gap-4" testID="paper-head">
        <Image src={r.photo} class="shrink-0 rounded" style={{ width: 88, height: 108 }} />
        <View class="min-w-0 flex-1 flex-col gap-2">
          <Text class="text-2xl font-bold leading-7 text-paper-foreground">{r.name}</Text>
          <View class="flex-row gap-4 pt-1.5">
            <View class="flex-col gap-2">
              <Each of={r.contacts.slice(0, 2)}>
                {(contact) => (
                  <View class="flex-row items-center gap-1.5">
                    <Icon name={contact().icon} size={12} class="tint-paper-faint" />
                    <Text class="text-[11px] text-paper-text">{contact().text}</Text>
                  </View>
                )}
              </Each>
            </View>
            <View class="flex-col gap-2">
              <Each of={r.contacts.slice(2)}>
                {(contact) => (
                  <View class="flex-row items-center gap-1.5">
                    <Icon name={contact().icon} size={12} class="tint-paper-faint" />
                    <Text class="text-[11px] text-paper-text">{contact().text}</Text>
                  </View>
                )}
              </Each>
            </View>
          </View>
        </View>
      </View>

      <Section title="Education">
        <Each of={r.education}>
          {(entry) => <Entry primary={entry().school} secondary={entry().degree} dates={entry().dates} />}
        </Each>
      </Section>

      <Section title="Skills">
        <Each of={r.skills}>
          {(group) => (
            <View class="flex-col">
              <Bullet>
                <Text class="flex-1 text-[12.5px] font-semibold leading-[18.1px] text-paper-foreground">
                  {group().heading}
                </Text>
              </Bullet>
              <Each of={group().items}>
                {(item) => (
                  <Bullet detail>
                    <Text class="flex-1 text-[11.5px] leading-[16.7px] text-paper-body">{item()}</Text>
                  </Bullet>
                )}
              </Each>
            </View>
          )}
        </Each>
      </Section>

      <Section title="Work Experience">
        <Each of={r.experience}>
          {(job) => (
            <View class={`flex-col ${sectionGap}`}>
              <Entry emphasized primary={job().company} secondary={job().role} dates={job().dates} />
              <Each of={job().bullets}>
                {(bullet) => (
                  <Bullet detail>
                    <Text class="flex-1 text-[11.5px] leading-[16.7px] text-paper-body">{bullet()}</Text>
                  </Bullet>
                )}
              </Each>
            </View>
          )}
        </Each>
      </Section>
    </View>
  );
}
