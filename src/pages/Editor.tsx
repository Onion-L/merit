// The editor: the resume's fields on the left, its paper in the middle under
// a floating toolbar, the look of it on the right, and the status line below.
import { Scroll, View, computed, signal, windowSize } from "nsh";
import { FieldsSidebar } from "../components/FieldsSidebar";
import { FloatToolbar } from "../components/FloatToolbar";
import { Inspector } from "../components/Inspector";
import type { Setting } from "../components/Inspector";
import { PAPER, ResumePaper } from "../components/ResumePaper";
import { StatusBar } from "../components/StatusBar";
import { defaultSettings } from "../data/editor";
import type { Resume } from "../data/resume";
import { responsive, viewport } from "../ui";

/** The room the preview keeps around the paper. */
const PREVIEW_INSET = 48;
/** The toolbar (40 points) with its margin from the preview's edge, and the paper's. */
const TOOLBAR_INSET = 12 + 40 + 8;
/** The toolbar along the preview's top: its height, margins, and the paper's own top margin. */
const TOOLBAR_TOP = 12 + 40 + 16;

export function Editor(props: { resume: Resume; onHome: () => void; testID?: string }) {
  const view = signal("fields");
  const layout = signal("left");
  const showTags = signal(false);
  const tool = signal("edit");
  const settings = signal({ ...defaultSettings });

  // The paper keeps its size while it fits the preview; narrower, it shrinks to fit.
  const scale = computed(() => {
    const panels = responsive(260, 232, 0) + responsive(300, 264, 0);
    return Math.min(1, (windowSize().width - panels - PREVIEW_INSET) / PAPER.width);
  });
  // The toolbar stands in the preview's margin while the paper leaves room for it
  // on both sides; in a narrower preview it lies along the top instead.
  const toolbarAlongTop = computed(() => {
    const preview = windowSize().width - responsive(260, 232, 0) - responsive(300, 264, 0);
    return preview < PAPER.width + 2 * TOOLBAR_INSET;
  });
  const hidden = () => viewport() === "compact";

  return (
    <View class="min-h-0 flex-1 flex-col bg-background" testID={props.testID}>
      <View class="min-h-0 flex-1 flex-row">
        <FieldsSidebar
          resume={props.resume}
          view={view}
          onViewChange={(id) => view.set(id)}
          layout={layout}
          onLayoutChange={(id) => layout.set(id)}
          showTags={showTags}
          onShowTagsChange={(shown) => showTags.set(shown)}
          onBack={props.onHome}
          style={{ width: responsive(260, 232, 0) }}
          classList={{ hidden: hidden() }}
          testID="fields-sidebar"
        />

        <View class="relative min-w-0 flex-1" testID="preview">
          <Scroll
            class="flex-1"
            contentClass={toolbarAlongTop() ? `items-center pb-5 pt-[${TOOLBAR_TOP}px]` : "items-center py-5"}
          >
            <View testID="paper-box" style={{ width: PAPER.width * scale(), height: PAPER.height * scale() }}>
              <View style={{ transform: `scale(${scale()})`, transformOrigin: "top left" }}>
                <ResumePaper resume={props.resume} testID="paper" />
              </View>
            </View>
          </Scroll>
          <FloatToolbar
            tool={tool}
            onToolChange={(id) => (id === "home" ? props.onHome() : tool.set(id))}
            class={toolbarAlongTop() ? "absolute left-1/2 top-3 -translate-x-1/2 flex-row" : "absolute left-3 top-[250px]"}
            testID="float-toolbar"
          />
        </View>

        <Inspector
          settings={settings}
          onChange={(key: Setting, value) => settings.set({ ...settings(), [key]: value })}
          style={{ width: responsive(300, 264, 0) }}
          classList={{ hidden: hidden() }}
          testID="inspector"
        />
      </View>
      <StatusBar testID="status-bar" />
    </View>
  );
}
