// The templates, each with what a resume in it looks like: the choice to
// make before starting a resume from one.
import { Scroll, Text, View, signal } from "nsh";
import { tx, templateDescription, templateName } from "../i18n";
import { sampleIn } from "../domain/sample";
import { templateIds } from "../domain/resume";
import type { TemplateId } from "../domain/resume";
import { A4 } from "../layout/document";
import { Sheet } from "../layout/render";
import { laidOut } from "../layout/use";
import { Button, Dialog } from "../ui";
import { closeTemplateChooser, templateChooserOpen } from "../shell/overlays";
import { newFromTemplate } from "../shell/actions";

const THUMB = 176;

/** One template, large enough to judge, and the way to start in it. */
function Choice(props: { template: TemplateId; onChoose: (template: TemplateId) => void }) {
  const sample = signal(sampleIn(props.template));
  const pages = laidOut(sample);
  return (
    <Button variant="outline" onPress={() => props.onChoose(props.template)} class="h-auto flex-col items-stretch gap-0 rounded-xl p-3" accessibilityLabel={tx("library.useTemplate")} testID={`choose-${props.template}`}>
      <View class="w-full items-center overflow-hidden rounded-lg bg-well py-4">
        <Sheet page={pages().document.pages[0]} scale={THUMB / A4.width} />
      </View>
      <View class="flex-col gap-1 pt-3">
        <Text class="text-[13px] font-semibold text-foreground">{templateName(props.template)}</Text>
        <Text class="text-[11.5px] leading-4 text-muted-foreground">{templateDescription(props.template)}</Text>
      </View>
    </Button>
  );
}

export function TemplateChooser() {
  const open = templateChooserOpen;
  return (
    <Dialog
      open={open()}
      onOpenChange={(value) => {
        if (!value) closeTemplateChooser();
      }}
      title={tx("library.fromTemplate")}
      description={tx("library.templatesBody")}
      width={720}
      testID="template-chooser"
    >
      {/* Nine cards are more than a window holds: the grid scrolls, so the last of them is as reachable as the first. */}
      <Scroll class="h-[640px]" contentClass="grid w-full grid-cols-3 gap-3" testID="template-chooser-scroll">
        <Each of={templateIds} key={(template) => template}>
          {(template) => (
            <Choice
              template={template()}
              onChoose={(chosen) => {
                closeTemplateChooser();
                newFromTemplate(chosen);
              }}
            />
          )}
        </Each>
      </Scroll>
    </Dialog>
  );
}
