// A development entry: the three templates side by side, as the pages come
// out. Opened by its test, to look at the layout while it is worked on.
import { Image, Scroll, Text, View, mount, signal } from "nsh";
import "../ui/fonts";
import { installScrollbars } from "../ui/scroll";
import { installTranslations } from "../i18n";
import { createSampleResume } from "../domain/sample";
import { templateDefaults, templateIds } from "../domain/resume";
import { layoutResume } from "../layout/compose";
import { Sheet } from "../layout/render";
import { measurer, settleFonts } from "../layout/measure";
import { pageToPng } from "../layout/paint";
import type { Page } from "../layout/document";

installTranslations();
installScrollbars();

const ready = signal(false);
const note = signal("settling");
void settleFonts()
  .then((changed) => {
    note.set(`settled, changed=${String(changed)}`);
    ready.set(true);
  })
  .catch((error) => note.set(`failed: ${String(error)}`));

/** The page as its PNG export comes out, under the page as the preview draws it. */
function Exported(props: { page: Page; scale: number }) {
  const url = signal<string | null>(null);
  const note = signal("");
  void pageToPng(props.page, measurer)
    .then((blob) => url.set(URL.createObjectURL(blob)))
    .catch((error) => note.set(`no image here: ${String(error).slice(0, 60)}`));
  return (
    <View class="items-center" testID={`exported-${props.page.index}`}>
      <If when={url()} else={<Text class="text-xs text-muted-foreground">{note()}</Text>}>
        <Image src={url() ?? ""} style={{ width: props.page.width * props.scale, height: props.page.height * props.scale }} />
      </If>
    </View>
  );
}

function Pages() {
  const scale = 0.62;
  return (
    <Scroll horizontal class="flex-1 bg-background p-6" testID="gallery">
      <View class="flex-row items-start gap-6">
        {templateIds.map((template) => {
          const defaults = templateDefaults[template];
          const sample = createSampleResume();
          const { document } = layoutResume({ ...sample, template, style: { ...sample.style, font: defaults.font, accent: defaults.accent } }, measurer);
          return (
            <View class="flex-col gap-3">
              <Text class="text-xs text-muted-foreground">
                {template}: {document.pages.length} pages
              </Text>
              <View class="flex-col gap-6">
                {document.pages.map((page) => (
                  <View class="flex-col gap-4">
                    <View class="shadow-sheet">
                      <Sheet page={page} scale={scale} />
                    </View>
                    <View class="shadow-sheet">
                      <Exported page={page} scale={scale} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </Scroll>
  );
}

function Gallery() {
  return (
    <View class="flex-1 flex-col bg-background" testID="gallery">
      <If when={ready()} else={<Text testID="note">{note()}</Text>}>
        <Pages />
      </If>
    </View>
  );
}

mount(Gallery);
