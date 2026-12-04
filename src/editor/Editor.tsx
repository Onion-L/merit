// The editor: the resume's fields on the left, its pages in the middle under
// a zoom control, the look of it on the right, and the state of its saving
// under everything. In a window too narrow for all three, the panels come
// forward as sheets over the pages.
import { Button as BaseButton, ResizablePanel, ResizablePanelGroup } from "nsh/base";
import { Scroll, Text, View, createMotion, effect, keymap } from "nsh";
import type { JSX } from "nsh";
import { createResume } from "../domain/resume";
import type { Resume } from "../domain/resume";
import { tx } from "../i18n";
import { findResume, librarySaveState, redo, saveNow, undo } from "../store/library";
import { activeResumeId } from "../store/session";
import { inDark } from "../store/settings";
import { motion, screenEnter } from "../ui/motion";
import { responsive, viewport } from "../ui/window";
import { IconButton, Spinner } from "../ui";
import { Icon } from "../ui";
import { requestExport } from "../shell/overlays";
import { FieldsPanel } from "./FieldsPanel";
import { Inspector } from "./Inspector";
import { Preview } from "./Preview";
import type { Zoom } from "./Preview";
import { zoomSteps } from "./Preview";
import editWith from "./edit";
import { editorState, reveal } from "./state";
import type { EditorState } from "./state";

type SaveState = ReturnType<typeof librarySaveState>;

/** What the editor has when its resume is gone from under it, for the moment before it is taken away. */
const GONE: Resume = createResume({ name: "", template: "classic" });

/** The shares of the page's points a step of the zoom goes through. */
const stepFrom = (now: number, direction: 1 | -1): number => (direction > 0 ? zoomSteps.find((step) => step > now + 0.001) : [...zoomSteps].reverse().find((step) => step < now - 0.001)) ?? now;

/** A panel brought forward over the pages in a narrow window. */
function Sheet(props: { side: "left" | "right"; onClose: () => void; children?: JSX.Element }) {
  const enter = createMotion({ enter: props.side === "left" ? "fadeInLeft" : "fadeInRight", spring: motion.spring });
  return (
    <View class="absolute inset-0" testID={`sheet-${props.side}`}>
      <View class="absolute inset-0 bg-black/30" onPress={props.onClose} accessibilityLabel={tx("common.close")} testID="sheet-backdrop" />
      <View style={enter.style} class={`absolute inset-y-0 w-[300px] bg-sidebar shadow-dialog ${props.side === "left" ? "left-0" : "right-0"}`} testID={`sheet-${props.side}-panel`}>
        {props.children}
      </View>
    </View>
  );
}

/** How the pages are scaled, and the way to change it. */
function ZoomPill(props: { state: EditorState; compact: () => boolean; onPanels: (side: "left" | "right") => void }) {
  const state = props.state;
  const zoom = state.zoom;
  const at = (): number => (zoom() === "fit" ? 1 : (zoom() as number));
  const label = () => (zoom() === "fit" ? tx("preview.fitPage") : `${Math.round((zoom() as number) * 100)}%`);
  const small = "rounded-full";
  return (
    <View class="absolute inset-x-0 bottom-3 flex-row items-center justify-center" testID="zoom-pill-wrap">
      <View class="pointer-events-auto flex-row items-center gap-0.5 rounded-full border border-border bg-surface p-0.5 shadow-menu" testID="zoom-pill">
        <If when={props.compact()}>
          <IconButton icon="panel-left" iconSize={14} box={24} onPress={() => props.onPanels("left")} label={tx("editor.fields")} testID="toggle-fields" />
        </If>
        <IconButton icon="zoom-out" iconSize={14} box={24} onPress={() => zoom.set(stepFrom(at(), -1))} label={tx("preview.zoomOut")} shortcut="mod+-" testID="zoom-out" />
        <BaseButtonText label={label()} onPress={() => zoom.set(zoom() === "fit" ? 1 : "fit")} testID="zoom-label" accessibilityLabel={zoom() === "fit" ? tx("preview.actualSize") : tx("preview.fitPage")} />
        <IconButton icon="zoom-in" iconSize={14} box={24} onPress={() => zoom.set(stepFrom(at(), 1))} label={tx("preview.zoomIn")} shortcut="mod+=" testID="zoom-in" />
        <If when={zoom() !== "fit"}>
          <IconButton icon="move-horizontal" iconSize={14} box={24} onPress={() => zoom.set("fit")} label={tx("preview.fitPage")} shortcut="mod+0" testID="zoom-fit" />
        </If>
        <If when={props.compact()}>
          <IconButton icon="panel-right" iconSize={14} box={24} onPress={() => props.onPanels("right")} label={tx("inspector.style")} testID="toggle-inspector" />
        </If>
      </View>
    </View>
  );
}


/** The zoom's own label, pressed to go to the actual size or back to fitting. */
function BaseButtonText(props: { label: string; onPress: () => void; accessibilityLabel: string; testID: string }) {
  return (
    <BaseButton class="h-6 min-w-[76px] flex-row items-center justify-center rounded-full px-2 text-[11px] font-medium tabular-nums text-foreground transition duration-100 hover:bg-accent active:scale-95" onPress={props.onPress} accessibilityLabel={props.accessibilityLabel} testID={props.testID}>
      <Text>{props.label}</Text>
    </BaseButton>
  );
}

/** Whether the resume is saved, in the one place the user looks to know. */
function Saved() {
  const state = librarySaveState;
  return (
    <View class="flex-row items-center gap-1.5" testID="save-state" accessibilityLabel={savedText(state())}>
      <If when={state() === "saved"}>
        <Icon name="circle-check" size={12} class="tint-success" />
      </If>
      <If when={state() === "dirty"}>
        <View class="size-1.5 rounded-full bg-muted-foreground" />
      </If>
      <If when={state() === "pending" || state() === "saving"}>
        <Spinner size={12} />
      </If>
      <If when={state() === "error"}>
        <Icon name="circle-alert" size={12} class="tint-destructive" />
      </If>
      <Text class={`text-[11px] ${state() === "error" ? "text-destructive" : "text-muted-foreground"}`} testID="save-text">
        {savedText(state())}
      </Text>
      <If when={state() === "error"}>
        <BaseButton class="rounded-(--radius) bg-secondary px-1.5 py-0.5 text-[10.5px] font-medium text-secondary-foreground transition duration-100 hover:bg-secondary/80 active:scale-95" onPress={() => void saveNow()} accessibilityLabel={tx("common.retry")} testID="save-retry">
          {tx("common.retry")}
        </BaseButton>
      </If>
    </View>
  );
}

function savedText(state: SaveState): string {
  if (state === "saved") return tx("status.saved");
  if (state === "dirty") return tx("status.unsaved");
  if (state === "error") return tx("status.saveError");
  return tx("status.saving");
}

export function Editor(props: { resumeId: string }) {
  const resume = () => findResume(props.resumeId) ?? GONE;
  const state = editorState(resume);
  const edit = editWith(props.resumeId);
  const enter = createMotion({ initial: { opacity: 1 } });
  const compact = () => viewport() === "compact";
  // The columns' widths until the user drags the fields panel's handle to a width of their own.
  const leftWidth = responsive(284, 258, 0);
  const rightWidth = responsive(300, 268, 0);

  // The screen settles into place each time it comes to the front.
  effect(() => {
    if (activeResumeId() === props.resumeId) void enter.play({ duration: motion.base, keyframes: screenEnter });
  });

  // A panel opened as a sheet closes when the window is wide enough to hold it.
  effect(() => {
    if (!compact()) {
      state.leftOpen.set(false);
      state.rightOpen.set(false);
    }
  });

  const zoom = state.zoom;
  const at = () => (zoom() === "fit" ? 1 : (zoom() as number));
  // The shortcuts act on this resume only while it is the one in front.
  const here = (run: () => void) => () => {
    if (activeResumeId() === props.resumeId) run();
  };
  effect(() => {
    const stops = [
      keymap.bind(
        {
          "mod+z": here(() => undo(props.resumeId)),
          "shift+mod+z": here(() => redo(props.resumeId)),
          "mod+e": here(() => requestExport(props.resumeId)),
          "mod+b": here(() => state.leftOpen.set(!state.leftOpen())),
          "mod+alt+i": here(() => state.rightOpen.set(!state.rightOpen())),
          "mod+=": here(() => zoom.set(stepFrom(at(), 1))),
          "mod+-": here(() => zoom.set(stepFrom(at(), -1))),
          "mod+0": here(() => zoom.set(zoom() === "fit" ? 1 : "fit")),
        },
        { when: "notEditing" },
      ),
      // Saving is the one key that also works while a field is being typed in.
      keymap.bind({ "mod+s": here(() => void saveNow()) }, { when: "always" }),
    ];
    return () => stops.forEach((stop) => stop());
  });

  const onBlock = (ref: { module: string; entryId?: string }) => {
    state.lit.set(ref);
    if (compact()) state.leftOpen.set(true);
    reveal(state.toFields, ref);
  };
  const closeSheets = () => {
    state.leftOpen.set(false);
    state.rightOpen.set(false);
  };

  return (
    <View style={enter.style} class="min-h-0 flex-1 flex-col bg-background" testID="editor">
      <View class="relative min-h-0 flex-1 flex-row" testID="editor-body">
        <ResizablePanelGroup
          axis="horizontal"
          class="min-w-0 flex-1 flex-row"
          handleClass="bg-border"
          handleThumbClass="h-5 w-[3px] rounded-full bg-muted-foreground opacity-0 transition group-hover:opacity-40"
          handleAccessibilityLabel={tx("editor.resizePanel")}
          testID="editor-columns"
        >
          <ResizablePanel
            visible={!compact()}
            size={state.leftWidth() ?? leftWidth}
            minSize={220}
            maxSize={480}
            fixed
            onResize={(e) => state.leftWidth.set(e.size)}
            testID="left-column"
          >
            <FieldsPanel state={state} edit={edit} />
          </ResizablePanel>
          <ResizablePanel class="relative min-w-0 flex-1 flex-col" testID="preview-column">
            <Preview
              resume={resume}
              zoom={state.zoom}
              dark={inDark}
              lit={state.lit}
              reveal={state.toPreview}
              onBlock={onBlock}
              onPage={(current, total) => state.page.set({ current, total })}
              testID="preview-scroll"
            />
            <ZoomPill state={state} compact={compact} onPanels={(side) => (side === "left" ? state.leftOpen : state.rightOpen).set(true)} />
          </ResizablePanel>
        </ResizablePanelGroup>
        <If when={!compact()}>
          <View class="min-h-0 shrink-0" style={{ width: rightWidth }} testID="right-column">
            <Inspector state={state} edit={edit} />
          </View>
        </If>
        <If when={compact() && state.leftOpen()}>
          <Sheet side="left" onClose={closeSheets}>
            <FieldsPanel state={state} edit={edit} />
          </Sheet>
        </If>
        <If when={compact() && state.rightOpen()}>
          <Sheet side="right" onClose={closeSheets}>
            <Inspector state={state} edit={edit} />
          </Sheet>
        </If>
      </View>
      <View class="h-[26px] shrink-0 flex-row items-center justify-between border-t border-border bg-sidebar px-3" testID="status-bar">
        <Saved />
        <Text class="text-[11px] tabular-nums text-muted-foreground" testID="page-indicator">
          {tx("preview.page", { page: state.page().current, total: state.page().total })}
        </Text>
      </View>
    </View>
  );
}
